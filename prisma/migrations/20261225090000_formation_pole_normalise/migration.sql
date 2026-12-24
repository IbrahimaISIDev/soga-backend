-- Normalise les pôles saisis en texte libre vers les valeurs attendues par le site
-- ("technique", "managerial", "courte") : casse, accents, espaces, préfixe "pôle".
-- Les valeurs qui ne correspondent à aucun pôle restent telles quelles : l'admin
-- demandera d'en choisir un à la prochaine modification de la formation.
WITH brut AS (
  SELECT id, regexp_replace(translate(lower(trim(pole)), 'éèô', 'eeo'), '^pole\s+', '') AS valeur
  FROM "Formation"
),
normalise AS (
  SELECT id,
         CASE WHEN valeur IN ('courtes', 'formation courte', 'formations courtes') THEN 'courte'
              ELSE valeur
         END AS valeur
  FROM brut
)
UPDATE "Formation" f
SET pole = n.valeur
FROM normalise n
WHERE f.id = n.id
  AND n.valeur IN ('technique', 'managerial', 'courte')
  AND f.pole <> n.valeur;
