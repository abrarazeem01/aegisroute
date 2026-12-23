"""Stage 3: Link Graph Service (Neo4j + embedded local graph fallback).

Stores strictly privacy-safe, masked/hashed entity identifiers scoped per user (owner_id):
Nodes: Phone, Handle, PaymentTag, AgencyClaim, Corridor, ListingCluster, ImageHash
Edges: SHARED_IN, PROMOTES, CO_OCCURS_WITH, LINKS_TO_HOUSING
"""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from typing import Dict, List, Optional

from app.core.config import DATA_DIR, NEO4J_URI
from app.core.privacy import mask_identifier

GRAPH_DB_PATH = DATA_DIR / "aegis_graph.db"


class GraphService:
    def __init__(self, db_path=GRAPH_DB_PATH) -> None:
        self.db_path = db_path
        self.neo4j_configured = bool(NEO4J_URI)
        self._init_schema()

    def _conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._conn() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS graph_nodes (
                    id TEXT PRIMARY KEY,
                    owner_id TEXT NOT NULL DEFAULT '',
                    type TEXT NOT NULL,
                    label TEXT NOT NULL,
                    risk_category TEXT DEFAULT 'Moderate',
                    risk_score REAL DEFAULT 50.0,
                    metadata TEXT DEFAULT '{}',
                    updated_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS graph_edges (
                    owner_id TEXT NOT NULL DEFAULT '',
                    source TEXT NOT NULL,
                    target TEXT NOT NULL,
                    relation TEXT NOT NULL,
                    weight REAL DEFAULT 1.0,
                    PRIMARY KEY (owner_id, source, target, relation)
                );
                """
            )
            ncols = [r["name"] for r in conn.execute("PRAGMA table_info(graph_nodes)").fetchall()]
            if "owner_id" not in ncols:
                conn.execute("ALTER TABLE graph_nodes ADD COLUMN owner_id TEXT NOT NULL DEFAULT ''")
            tbl_sql = conn.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='graph_edges'").fetchone()
            if tbl_sql and "PRIMARY KEY (owner_id" not in (tbl_sql["sql"] or ""):
                conn.executescript(
                    """
                    DROP TABLE IF EXISTS graph_edges;
                    CREATE TABLE graph_edges (
                        owner_id TEXT NOT NULL DEFAULT '',
                        source TEXT NOT NULL,
                        target TEXT NOT NULL,
                        relation TEXT NOT NULL,
                        weight REAL DEFAULT 1.0,
                        PRIMARY KEY (owner_id, source, target, relation)
                    );
                    """
                )
            # Remove any unowned/seeded graph data so each user only sees their own graph
            conn.execute("DELETE FROM graph_nodes WHERE owner_id = ''")
            conn.execute("DELETE FROM graph_edges WHERE owner_id = ''")

    def upsert_node(
        self,
        node_id: str,
        node_type: str,
        label: str,
        risk_category: str = "Moderate",
        risk_score: float = 50.0,
        metadata: Optional[Dict[str, object]] = None,
        owner_id: str = "",
    ) -> None:
        scoped_id = f"{owner_id}:{node_id}" if owner_id else node_id
        now = datetime.now(timezone.utc).isoformat()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO graph_nodes (id, owner_id, type, label, risk_category, risk_score, metadata, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    label=excluded.label,
                    risk_category=excluded.risk_category,
                    risk_score=MAX(graph_nodes.risk_score, excluded.risk_score),
                    metadata=excluded.metadata,
                    updated_at=excluded.updated_at
                """,
                (scoped_id, owner_id, node_type, label, risk_category, float(risk_score), json.dumps(metadata or {}), now),
            )

    def upsert_edge(self, source: str, target: str, relation: str, weight: float = 1.0, owner_id: str = "") -> None:
        s_id = f"{owner_id}:{source}" if owner_id else source
        t_id = f"{owner_id}:{target}" if owner_id else target
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO graph_edges (owner_id, source, target, relation, weight)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(owner_id, source, target, relation) DO UPDATE SET
                    weight=graph_edges.weight + excluded.weight
                """,
                (owner_id, s_id, t_id, relation, float(weight)),
            )

    def ingest_assessment_entities(
        self,
        record_code: str,
        corridor: str,
        risk_category: str,
        risk_score: float,
        redacted_entities: Dict[str, List[str]],
        perceptual_hash: Optional[str] = None,
        source_type: str = "text_submission",
        owner_id: str = "",
    ) -> int:
        """Upsert privacy-safe masked entities & relationships for a screened artifact."""
        cluster_id = f"cluster:{record_code}"
        self.upsert_node(cluster_id, "ListingCluster", record_code, risk_category, risk_score, {"source_type": source_type}, owner_id=owner_id)

        corridor_id = f"corridor:{corridor}"
        self.upsert_node(corridor_id, "Corridor", corridor, risk_category, risk_score * 0.85, {"corridor": corridor}, owner_id=owner_id)
        self.upsert_edge(cluster_id, corridor_id, "PROMOTES", 1.0, owner_id=owner_id)

        created_entity_ids: List[str] = []

        for raw_phone in redacted_entities.get("phones", []):
            nid, masked = mask_identifier(raw_phone, prefix="TEL")
            self.upsert_node(nid, "Phone", masked, risk_category, risk_score, owner_id=owner_id)
            self.upsert_edge(nid, cluster_id, "SHARED_IN", 1.0, owner_id=owner_id)
            created_entity_ids.append(nid)

        for raw_handle in redacted_entities.get("handles", []):
            nid, masked = mask_identifier(raw_handle, prefix="HDL")
            self.upsert_node(nid, "Handle", masked, risk_category, risk_score, owner_id=owner_id)
            self.upsert_edge(nid, cluster_id, "PROMOTES", 1.0, owner_id=owner_id)
            created_entity_ids.append(nid)

        for raw_wallet in redacted_entities.get("wallets", []):
            nid, masked = mask_identifier(raw_wallet, prefix="PAY")
            self.upsert_node(nid, "PaymentTag", masked, risk_category, risk_score, owner_id=owner_id)
            self.upsert_edge(nid, cluster_id, "SHARED_IN", 1.0, owner_id=owner_id)
            created_entity_ids.append(nid)

        if perceptual_hash:
            img_id = f"img:{perceptual_hash[:12]}"
            self.upsert_node(img_id, "ImageHash", f"pHash:{perceptual_hash[:8]}", risk_category, risk_score, owner_id=owner_id)
            rel = "LINKS_TO_HOUSING" if source_type == "accommodation" else "SHARED_IN"
            self.upsert_edge(img_id, cluster_id, rel, 1.0, owner_id=owner_id)
            created_entity_ids.append(img_id)

        for i in range(len(created_entity_ids)):
            for j in range(i + 1, len(created_entity_ids)):
                self.upsert_edge(created_entity_ids[i], created_entity_ids[j], "CO_OCCURS_WITH", 1.0, owner_id=owner_id)

        return len(created_entity_ids)

    def get_graph(self, entity_type: Optional[str] = None, limit: int = 120, owner_id: str = "") -> Dict[str, object]:
        with self._conn() as conn:
            if entity_type and entity_type != "All":
                nodes = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT * FROM graph_nodes WHERE owner_id=? AND type=? ORDER BY risk_score DESC LIMIT ?",
                        (owner_id, entity_type, limit),
                    ).fetchall()
                ]
            else:
                nodes = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT * FROM graph_nodes WHERE owner_id=? ORDER BY risk_score DESC LIMIT ?",
                        (owner_id, limit),
                    ).fetchall()
                ]
            node_ids = {n["id"] for n in nodes}
            all_edges = [dict(r) for r in conn.execute("SELECT * FROM graph_edges WHERE owner_id=?", (owner_id,)).fetchall()]
            edges = [e for e in all_edges if e["source"] in node_ids and e["target"] in node_ids]
        for n in nodes:
            try:
                n["metadata"] = json.loads(n["metadata"])
            except Exception:
                n["metadata"] = {}
        return {
            "backend_mode": "neo4j_configured" if self.neo4j_configured else "embedded_cypher_compatible_graph",
            "node_count": len(nodes),
            "edge_count": len(edges),
            "nodes": nodes,
            "edges": edges,
        }

    def expand_node(self, node_id: str, owner_id: str = "") -> Dict[str, object]:
        with self._conn() as conn:
            edges = [
                dict(r)
                for r in conn.execute(
                    "SELECT * FROM graph_edges WHERE owner_id=? AND (source=? OR target=?)",
                    (owner_id, node_id, node_id),
                ).fetchall()
            ]
            ids = {node_id}
            for e in edges:
                ids.add(e["source"])
                ids.add(e["target"])
            placeholders = ",".join("?" for _ in ids)
            nodes = [
                dict(r)
                for r in conn.execute(
                    f"SELECT * FROM graph_nodes WHERE owner_id=? AND id IN ({placeholders})",
                    (owner_id, *tuple(ids)),
                ).fetchall()
            ]
        return {"center": node_id, "nodes": nodes, "edges": edges}

    def check_neo4j_connectivity(self) -> None:
        """When NEO4J_URI is configured, verify live AuraDB/Bolt connectivity or raise."""
        if not self.neo4j_configured:
            return
        from app.core.config import NEO4J_PASSWORD, NEO4J_USER
        from neo4j import GraphDatabase

        driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
        try:
            driver.verify_connectivity()
        finally:
            driver.close()


graph_service = GraphService()
