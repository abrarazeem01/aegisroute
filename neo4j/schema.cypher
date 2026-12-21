// =============================================================================
// AEGISROUTE — Neo4j Entity Intelligence Graph Schema & Ingestion Queries
// Only privacy-safe, hashed/redacted public identifiers are stored.
// =============================================================================

// --- Constraints ---
CREATE CONSTRAINT phone_id_unique IF NOT EXISTS FOR (n:Phone) REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT handle_id_unique IF NOT EXISTS FOR (n:Handle) REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT payment_id_unique IF NOT EXISTS FOR (n:PaymentTag) REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT agency_id_unique IF NOT EXISTS FOR (n:AgencyClaim) REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT corridor_id_unique IF NOT EXISTS FOR (n:Corridor) REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT cluster_id_unique IF NOT EXISTS FOR (n:ListingCluster) REQUIRE n.id IS UNIQUE;
CREATE CONSTRAINT image_hash_unique IF NOT EXISTS FOR (n:ImageHash) REQUIRE n.id IS UNIQUE;

// --- Indexes ---
CREATE INDEX cluster_risk_idx IF NOT EXISTS FOR (c:ListingCluster) ON (c.risk_category);
CREATE INDEX corridor_code_idx IF NOT EXISTS FOR (c:Corridor) ON (c.code);
CREATE INDEX phone_risk_idx IF NOT EXISTS FOR (p:Phone) ON (p.risk_score);
CREATE INDEX image_phash_idx IF NOT EXISTS FOR (i:ImageHash) ON (i.phash);

// --- Parameterized Ingestion Template (Upsert Listing Cluster + Entities) ---
// MERGE (c:ListingCluster {id: $cluster_id})
//   SET c.label = $label, c.risk_category = $risk_category, c.risk_score = $risk_score, c.updated_at = datetime()
// MERGE (cor:Corridor {id: $corridor_id})
//   SET cor.code = $corridor_code, cor.label = $corridor_label
// MERGE (c)-[:PROMOTES]->(cor)
//
// FOREACH (ph IN $phones |
//   MERGE (p:Phone {id: ph.hash_id})
//     SET p.masked_label = ph.masked_label, p.risk_score = ph.risk_score
//   MERGE (p)-[:SHARED_IN]->(c)
// )
//
// FOREACH (im IN $image_hashes |
//   MERGE (img:ImageHash {id: im.id})
//     SET img.phash = im.phash, img.reuse_count = im.reuse_count
//   MERGE (img)-[:LINKS_TO_HOUSING]->(c)
// );
