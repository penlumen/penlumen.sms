-- Each school's portal address (its own domain), for links in emails and
-- for signing in to connected apps. Filled in the first time someone signs in
-- from it; editable in School Settings.
ALTER TABLE "School" ADD COLUMN "web_url" TEXT;
