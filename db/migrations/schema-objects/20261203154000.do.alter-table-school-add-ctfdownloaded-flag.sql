-- flag set once a teacher has downloaded the results CTF file
IF NOT EXISTS(
                SELECT *
                FROM sys.columns
               WHERE object_ID = object_id('mtc_admin.school')
                 AND col_name(object_ID, column_Id) = 'ctfDownloaded')
    BEGIN
        ALTER TABLE [mtc_admin].[school]
            ADD [ctfDownloaded] BIT
            CONSTRAINT [DF_school_ctfDownloaded] DEFAULT 0 NOT NULL;
    END
