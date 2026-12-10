-- Lab was renamed again, from MPL (Multi Purpose Lab) to MVS (Multi-Purpose
-- Virtual-Lab System). As in 20261209090000_rename_app_keys, connected apps
-- keep their client IDs, secrets, tokens, webhook settings and scores: only
-- the catalog key changes.
UPDATE "IntegrationApp" SET "key" = 'mvs' WHERE "key" = 'mpl';
