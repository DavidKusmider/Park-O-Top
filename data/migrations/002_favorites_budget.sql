-- Step 3: favourite parkings and a monthly budget per user.
-- Applied automatically by PHP/config.php (migrate_schema) on existing databases;
-- new databases get it from data/init.sql.

CREATE TABLE IF NOT EXISTS Favorites(
	idFavorite INT NOT NULL AUTO_INCREMENT,
	idUser INT NOT NULL,
	name VARCHAR(100),
	address VARCHAR(255),
	lat DECIMAL(15,12) NOT NULL,
	lng DECIMAL(15,12) NOT NULL,
	capacity INT NOT NULL DEFAULT 0,
	fee TINYINT NOT NULL DEFAULT -1,
	card TINYINT NOT NULL DEFAULT -1,
	cash TINYINT NOT NULL DEFAULT -1,
	openingHours VARCHAR(255),
	createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY (idFavorite),
	UNIQUE KEY favorite_place (idUser, lat, lng),
	FOREIGN KEY (idUser) REFERENCES Users(idUser) ON DELETE CASCADE
);

ALTER TABLE Users ADD COLUMN budget DECIMAL(7,2) NULL;
