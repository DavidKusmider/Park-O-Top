-- Runs once, on the first start of the database container,
-- inside the database named by MYSQL_DATABASE (.env).

-- The file is UTF-8 (accents in the demo data)
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS Addresses(
	idAddress INT NOT NULL AUTO_INCREMENT,
	houseNumber VARCHAR(10),
	street VARCHAR(100),
	city VARCHAR(100),
	country VARCHAR(100),
	postalCode INT,
	lat DECIMAL(15,12) NOT NULL,
	lng DECIMAL(15,12) NOT NULL,
	PRIMARY KEY (idAddress)
);

CREATE TABLE IF NOT EXISTS Users(
	idUser INT NOT NULL AUTO_INCREMENT,
	email VARCHAR(100) NOT NULL UNIQUE,
	lastName VARCHAR(100),
	firstName VARCHAR(100),
	passwd VARCHAR(100) NOT NULL,
	budget DECIMAL(7,2) NULL,
	PRIMARY KEY (idUser)
);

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
-- Rate limit counters (login, sign-up, contact form, address lookups)
CREATE TABLE IF NOT EXISTS RateLimits (
	bucket CHAR(40) NOT NULL PRIMARY KEY,
	hits INT UNSIGNED NOT NULL,
	resetAt INT UNSIGNED NOT NULL,
	KEY idx_reset (resetAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS Parking(
	idParking INT NOT NULL AUTO_INCREMENT,
	idAddress INT,
	name VARCHAR(100),
	PRIMARY KEY (idParking),
	FOREIGN KEY (idAddress) REFERENCES Addresses(idAddress) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ParkingVisite(
	idVisite INT NOT NULL AUTO_INCREMENT,
	idUser INT,
	idParking INT,
	dateVisited DATE,
	expenses DECIMAL(5,2),
	PRIMARY KEY (idVisite),
	FOREIGN KEY (idUser) REFERENCES Users(idUser) ON DELETE CASCADE,
	FOREIGN KEY (idParking) REFERENCES Parking(idParking) ON DELETE CASCADE
);


-- Data used for testing purposes

INSERT INTO Addresses VALUES(NULL,'12 bis','Quai de la Tournelle', 'Paris', 'France', 75005, 48.850800000000, 2.354800000000);
INSERT INTO Addresses VALUES(NULL,'145','Avenue du Parc', 'Cergy', 'France', 95000, 49.037400000000, 2.075600000000);

-- Demo account: demo@parkotop.fr / Demo1234!
INSERT INTO Users VALUES(NULL,'demo@parkotop.fr', 'Démo', 'Compte', '$2y$10$shBjEXVEe4NIlc8.EojzVu.sm1.26.rKTk85faAPAgcYMLDH7OIaK', 50.00);

INSERT INTO Parking VALUES(NULL, 1, 'Parking du port');
INSERT INTO Parking VALUES(NULL, 1, 'Parking souterrain');
INSERT INTO Parking VALUES(NULL, 2, NULL);

INSERT INTO ParkingVisite VALUES(NULL,1, 1, '2018-09-24', 7.0);
INSERT INTO ParkingVisite VALUES(NULL,1, 1, '2018-09-25', 7.0);
INSERT INTO ParkingVisite VALUES(NULL,1, 2, '2019-09-24', 0.0);
INSERT INTO ParkingVisite VALUES(NULL,1, 1, '2022-09-24', 7.0);
INSERT INTO ParkingVisite VALUES(NULL,1, 1, '2022-11-25', 7.0);
INSERT INTO ParkingVisite VALUES(NULL,1, 2, '2022-12-24', 0.0);
INSERT INTO ParkingVisite VALUES(NULL,1, 2, '2023-01-15', 8.0);
INSERT INTO ParkingVisite VALUES(NULL,1, 3, '2023-02-01', 5.0);
INSERT INTO ParkingVisite VALUES(NULL,1, 2, '2023-03-15', 8.0);
INSERT INTO ParkingVisite VALUES(NULL,1, 3, '2023-04-01', 5.0);
INSERT INTO ParkingVisite VALUES(NULL,1, 1, '2023-04-08', 1.5);
INSERT INTO ParkingVisite VALUES(NULL,1, 1, '2023-04-10', 7.0);
INSERT INTO ParkingVisite VALUES(NULL,1, 1, '2023-04-10', 1.5);
INSERT INTO ParkingVisite VALUES(NULL,1, 1, '2023-04-12', 7.0);
