ALTER TABLE ahorros_mensuales ADD COLUMN repuesto_finalizado_centimos INTEGER CHECK(repuesto_finalizado_centimos BETWEEN 0 AND repuesto_centimos);
ALTER TABLE ahorros_mensuales ADD COLUMN retirado_finalizado_centimos INTEGER CHECK(retirado_finalizado_centimos BETWEEN 0 AND retirado_centimos);

-- Las retiradas de intereses repuestas siguen en el saldo como movimientos
-- contables, sin referencia al concepto de deuda que ya se eliminó.
DROP VIEW vista_resumen;
CREATE TABLE movimientos_intereses_nuevo (
 perfil_id INTEGER NOT NULL REFERENCES perfil(id) ON DELETE CASCADE,
 orden INTEGER NOT NULL CHECK(orden>=0),
 retirada_id TEXT,
 id TEXT NOT NULL CHECK(length(trim(id))>0),
 fecha TEXT NOT NULL CHECK(length(fecha)=10 AND fecha GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND date(fecha) IS NOT NULL AND date(fecha)=fecha),
 concepto TEXT NOT NULL CHECK(length(trim(concepto))>0),
 importe_centimos INTEGER NOT NULL,
 PRIMARY KEY(perfil_id,id),
 UNIQUE(perfil_id,orden),
 FOREIGN KEY(perfil_id,retirada_id) REFERENCES retiradas_deuda_interna(perfil_id,id) ON DELETE CASCADE,
 CHECK((importe_centimos<0 AND (retirada_id IS NOT NULL OR id GLOB 'settled-withdraw-*')) OR
       (importe_centimos>=0 AND retirada_id IS NULL))
) STRICT;
INSERT INTO movimientos_intereses_nuevo (perfil_id,orden,retirada_id,id,fecha,concepto,importe_centimos)
 SELECT perfil_id,orden,retirada_id,id,fecha,concepto,importe_centimos FROM movimientos_intereses;
DROP TABLE movimientos_intereses;
ALTER TABLE movimientos_intereses_nuevo RENAME TO movimientos_intereses;
CREATE INDEX intereses_por_fecha ON movimientos_intereses(perfil_id,fecha);

CREATE VIEW vista_resumen AS WITH importes AS (
 SELECT p.id,p.efectivo_centimos,p.oferta_hipoteca_centimos,
 d.saldo_inicial_centimos+COALESCE((SELECT SUM(CASE WHEN tipo='ingreso' THEN importe_centimos ELSE -importe_centimos END)
 FROM movimientos_diarios WHERE perfil_id=p.id AND estado='realizado' AND incluido_en_saldo_inicial=0),0) AS diario,
 COALESCE((SELECT SUM(COALESCE(aportacion_centimos,0)+repuesto_centimos-retirado_centimos) FROM ahorros_mensuales WHERE perfil_id=p.id),0) AS ahorro,
 i.saldo_inicial_centimos+COALESCE((SELECT SUM(importe_centimos) FROM movimientos_intereses WHERE perfil_id=p.id),0) AS intereses,
 COALESCE((SELECT SUM(aportacion_centimos) FROM inversiones_mensuales WHERE perfil_id=p.id),0) AS inversion
 FROM perfil p JOIN saldo_diario d ON d.perfil_id=p.id JOIN saldo_intereses i ON i.perfil_id=p.id)
 SELECT id AS perfil_id,diario/100.0 AS diario_euros,efectivo_centimos/100.0 AS efectivo_euros,
 ahorro/100.0 AS ahorro_euros,intereses/100.0 AS intereses_euros,inversion/100.0 AS inversion_euros,
 (ahorro+intereses+inversion)/100.0 AS patrimonio_euros,oferta_hipoteca_centimos/100.0 AS oferta_hipoteca_euros FROM importes;
