-- flag set once a teacher has viewed the results page
IF NOT EXISTS(
                SELECT *
                FROM sys.columns
               WHERE object_ID = object_id('mtc_admin.school')
                 AND col_name(object_ID, column_Id) = 'resultsViewed')
    BEGIN
        ALTER TABLE [mtc_admin].[school]
            ADD [resultsViewed] BIT
            CONSTRAINT [DF_school_resultsViewed] DEFAULT 0 NOT NULL;
    END
