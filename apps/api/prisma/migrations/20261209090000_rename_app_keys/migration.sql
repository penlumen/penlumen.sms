-- Exams was renamed from AMS (Assessment Management System) to AES
-- (Assessment and Exam System), and Lab from VLS (Virtual Lab System) to
-- MPL (Multi Purpose Lab). Connected apps keep their client IDs, secrets,
-- tokens, webhook settings and scores: only the catalog key changes.
UPDATE "IntegrationApp" SET "key" = 'aes' WHERE "key" = 'ams';
UPDATE "IntegrationApp" SET "key" = 'mpl' WHERE "key" = 'vls';
