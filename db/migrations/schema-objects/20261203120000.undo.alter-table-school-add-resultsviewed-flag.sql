ALTER TABLE [mtc_admin].[school]
    DROP CONSTRAINT IF EXISTS [DF_school_resultsViewed];
go

ALTER TABLE [mtc_admin].[school] DROP COLUMN IF EXISTS [resultsViewed];
