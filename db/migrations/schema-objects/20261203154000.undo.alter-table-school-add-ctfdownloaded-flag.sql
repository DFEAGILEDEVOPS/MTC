ALTER TABLE [mtc_admin].[school]
    DROP CONSTRAINT IF EXISTS [DF_school_ctfDownloaded];
go

ALTER TABLE [mtc_admin].[school] DROP COLUMN IF EXISTS [ctfDownloaded];
