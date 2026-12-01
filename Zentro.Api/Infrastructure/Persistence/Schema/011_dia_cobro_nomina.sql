ALTER TABLE perfil ADD COLUMN dia_cobro_nomina INTEGER CHECK(dia_cobro_nomina BETWEEN 1 AND 31);
