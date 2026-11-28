-- Classes in the order the school sets (Classes page), e.g. JSS 1 to SSS 3.
ALTER TABLE "Class" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

-- Start from the order they were created in, per branch.
UPDATE "Class" AS c
SET "position" = ordered.rn - 1
FROM (
  SELECT "uuid", ROW_NUMBER() OVER (PARTITION BY "branch_uuid" ORDER BY "created_at", "id") AS rn
  FROM "Class"
) AS ordered
WHERE c."uuid" = ordered."uuid";
