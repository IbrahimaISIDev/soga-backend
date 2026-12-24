-- Normalise le niveau et le rythme saisis en texte libre vers les libellés attendus
-- par le site (filtres du catalogue /formations), sans tenir compte de la casse,
-- des accents, des espaces ni des tirets.
-- Les valeurs qui ne correspondent à aucun libellé restent telles quelles : l'admin
-- demandera d'en choisir un à la prochaine modification de la formation.
WITH cle AS (
  SELECT id,
         regexp_replace(translate(lower(trim(niveau)), 'éèêô', 'eeeo'), '[\s_-]+', ' ', 'g') AS niveau,
         regexp_replace(translate(lower(trim(rythme)), 'éèêô', 'eeeo'), '[\s_-]+', ' ', 'g') AS rythme
  FROM "Formation"
),
normalise AS (
  SELECT id,
         CASE niveau
           WHEN 'technicien specialise' THEN 'Technicien Spécialisé'
           WHEN 'bts' THEN 'BTS'
           WHEN 'licence' THEN 'Licence'
           WHEN 'master' THEN 'Master'
         END AS niveau,
         CASE rythme
           WHEN 'temps plein' THEN 'Temps plein'
           WHEN 'alternance' THEN 'Alternance'
         END AS rythme
  FROM cle
)
UPDATE "Formation" f
SET niveau = COALESCE(n.niveau, f.niveau),
    rythme = COALESCE(n.rythme, f.rythme)
FROM normalise n
WHERE f.id = n.id
  AND (f.niveau <> COALESCE(n.niveau, f.niveau) OR f.rythme <> COALESCE(n.rythme, f.rythme));
