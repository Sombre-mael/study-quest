-- Lots B, D et E de PLAN-RAPPELS.md : séance du jour, rendez-vous du dimanche,
-- épreuve à J-3, relance après absence, et les quelques chiffres qui disent si
-- tout cela sert à quelque chose.

-- La dernière fois que ce device a ouvert l'app : c'est ce qui décide d'une
-- relance (J+3, J+7) et qui l'arrête dès le retour.
ALTER TABLE push_reminder ADD COLUMN last_seen_on TEXT;

-- La dernière fois qu'une notification a été ouverte (lien ?from=push).
ALTER TABLE push_reminder ADD COLUMN opened_from_push_on TEXT;

-- Le second rappel du jour : « il reste un peu de temps ce soir ».
ALTER TABLE push_reminder ADD COLUMN catch_up_hour INTEGER;
ALTER TABLE push_reminder ADD COLUMN catch_up_sent_on TEXT;

-- Le rendez-vous du dimanche.
ALTER TABLE push_reminder ADD COLUMN weekly_sent_on TEXT;

-- Les épreuves proches, au format [{ title, date }], et la dernière annonce
-- faite sous la forme "2026-12-14|3" (date de l'épreuve, jours restants).
ALTER TABLE push_reminder ADD COLUMN exams TEXT;
ALTER TABLE push_reminder ADD COLUMN exam_sent TEXT;

-- La relance après absence : 0 = aucune, 1 = J+3 envoyé, 2 = J+7 envoyé.
ALTER TABLE push_reminder ADD COLUMN winback_sent_on TEXT;
ALTER TABLE push_reminder ADD COLUMN winback_step INTEGER NOT NULL DEFAULT 0;

-- Compter ce qui part et quand, pour lire les chiffres du lot E en SQL.
ALTER TABLE push_reminder ADD COLUMN sent_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE push_reminder ADD COLUMN last_notif_at TEXT;

CREATE INDEX IF NOT EXISTS push_reminder_seen ON push_reminder (last_seen_on);
