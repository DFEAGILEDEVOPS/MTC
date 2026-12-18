IF NOT EXISTS (SELECT 1 FROM [mtc_admin].[accessArrangements] WHERE code = 'INV')
BEGIN
  INSERT INTO [mtc_admin].[accessArrangements] (displayOrder, [description], code)
  VALUES (8, 'Inverted on-screen number pad', 'INV');
END
