# PARK'O TOP

## About

A web app that searches for nearby parking lots (in France) and stores the user history to show him his expenses and other statistics.

## Dependencies

- Docker
- Docker Compose

Please note that this project doesn't work offline

## Important

You may need to wait a little after setting up the website, before using elements using the database, since it needs to load before.
For instance you may get the warning : `Warning: mysqli_connect(): (HY000/2002)`. In that case, just wait a couple of minutes.

## Installation

### Configuration (.env)

All keys and passwords are read from environment variables. Nothing secret is stored in the code.

1. Copy the example file: `cp .env.example .env` (`.env` is ignored by git).
2. Fill in the values:
   - `OPENCAGE_API_KEY`: OpenCage Geocoding key, from https://opencagedata.com/dashboard (used by the server only).
   - `SMTP_*` and `CONTACT_RECIPIENT`: optional, to receive the contact form by email (Gmail app password: https://myaccount.google.com/apppasswords).
   - `MYSQL_*`: database passwords of your choice.
   - `GOOGLE_MAPS_API_KEY`: Google Maps Platform key, from https://console.cloud.google.com/google/maps-apis/credentials. Enable the "Maps JavaScript API" and the "Routes API". The key is visible in the browser, so restrict it to your websites (HTTP referrers) and to these two APIs.
   - `GOOGLE_MAPS_MAP_ID`: optional Map ID (Map Management in the console). Default: `DEMO_MAP_ID`.

The map is Google Maps. The parkings still come from OpenStreetMap (Google has no capacity data), through a server-side cache. Routes come from the Google Routes API; if it is not enabled, the public OSRM demo server takes over.

Parkings come from the public Overpass servers, through a cache on the server. When they are all busy, the server uses Nominatim instead (same OpenStreetMap data). The free-slot estimate then uses the size of the town and is shown with "≈".

Demo account (created on the first start of the database): `demo@parkotop.fr` / `Demo1234!`

### How to install Docker & Docker Compose

#### Linux

Depending on your distribution:
- Red Hat & derivatives: `sudo yum install docker `
- Debian & derivatives: `sudo apt install docker.io`
- From the installation script: `curl −s https://get.docker.com/ | sudo sh`

Then:
- Install the Docker Compose plugin: `sudo apt install docker-compose-plugin`

#### Windows

- Download & install: https://docs.docker.com/desktop/install/windows-install/
- Run `wsl --update`

### How to build the containers

Run the following command in the root of this project (parking-app/): `docker compose up -d`


### How to stop the containers

Run the following command in the root of this project (parking-app/): `docker compose down`


#### If you get an error:

- Check if you can execute `docker ps` without sudo. If not then do the following:
	1. `sudo groupadd docker`
	2. `sudo gpasswd -a $USER docker`
	3. `sudo service docker restart`
	4. `sudo chown $USER /var/run/docker.sock`
	5. If docker compose still doesn't work then try restarting your computer
- If port 8000 is already used, change `APP_PORT` in `.env` and run `docker compose up -d` again.

## Security

- Passwords are hashed with Argon2id. Older bcrypt hashes are upgraded at the next login.
- New passwords need 8 characters or more, with at least one letter and one digit.
- Every form and every POST request carries a CSRF token tied to the session.
- Limits: 5 failed logins per account (20 per address) in 15 minutes, 5 sign-ups and 5 contact messages per address per hour, and limits on address and parking lookups.
- Session cookie: HttpOnly, SameSite=Lax, Secure over HTTPS. Sessions end after 2 hours without activity.
- Headers: Content-Security-Policy with a nonce (no inline event handlers), nosniff, frame denied, referrer and permissions policies, HSTS over HTTPS. Apache and PHP versions are hidden.
- Apache never serves `.env`, `.git`, `data/`, `docker/`, the Docker and Markdown files, or the PHP files that are only included.
- Every query uses prepared statements, and every endpoint checks that the data belongs to the logged-in user.

Behind a reverse proxy that handles HTTPS, set `TRUST_PROXY=1` in `.env`.

## Execution

### To open the website

Go to http://localhost:8000/ in your web browser

### To edit the database (admin)

1. Run `docker ps`
2. Get the CONTAINER ID (1st column) of the mysql IMAGE
3. Replace CONTAINER_ID with what you got in (2.), in `docker exec -ti CONTAINER_ID bash` and run it
4. Enter `mysql -p`
6. Enter the password that was defined in the variable MYSQL_ROOT_PASSWORD in .env
7. Enter `use usersdata;`
8. Enter the queries you want to do

## Authors

- Romain Barré
- Yann Etrillard
- David Kusmider
- Robin Meneust
- Baptiste Ruellan
