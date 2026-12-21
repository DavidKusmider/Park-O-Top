#!/bin/sh
# Import OpenStreetMap data into the Park'O Top database, so parking searches
# and free-slot estimates don't depend on the public Overpass servers.
#
#   docker compose --profile tools run --rm osm-import
#
# OSM_REGIONS: Geofabrik regions, separated by commas (see https://download.geofabrik.de/),
#              e.g. "europe/france/ile-de-france,europe/france/rhone-alpes" or "europe/france".
# OSM_FILE:    or a .osm.pbf file already downloaded (path inside the container, e.g. /data/my.osm.pbf),
#              sorted like the Geofabrik files (nodes, then ways, then relations).
set -eu

DATA=/data
mkdir -p "$DATA"
# Temporary files are removed even when a step fails
trap 'rm -f "$DATA"/filtered-*.osm.pbf "$DATA"/filtered-*.geojsonseq "$DATA"/info-*.json "$DATA"/name-*.txt "$DATA"/border-*.poly' EXIT
FILES=""
NAMES=""

if [ -n "${OSM_FILE:-}" ]; then
    FILES="$OSM_FILE"
    NAMES=$(basename "$OSM_FILE" .osm.pbf)
else
    REGIONS="${OSM_REGIONS:-europe/france/ile-de-france}"
    for region in $(echo "$REGIONS" | tr ',' ' '); do
        name=$(echo "$region" | tr '/' '_')
        file="$DATA/$name.osm.pbf"
        echo "==> Downloading $region (only if it changed since the last import)"
        # -z: send If-Modified-Since, so an unchanged extract is not downloaded again
        if [ -f "$file" ]; then
            curl -fL --retry 3 -z "$file" -o "$file" "https://download.geofabrik.de/$region-latest.osm.pbf"
        else
            curl -fL --retry 3 -o "$file" "https://download.geofabrik.de/$region-latest.osm.pbf"
        fi
        # Exact border of the region: local answers are only given inside it
        curl -fsL --retry 3 -o "$DATA/$name.poly" "https://download.geofabrik.de/$region.poly" || rm -f "$DATA/$name.poly"
        FILES="$FILES $file"
        NAMES="$NAMES $region"
    done
fi

i=0
for file in $FILES; do
    i=$((i + 1))
    echo "==> Keeping parkings and activities of $(basename "$file")"
    # Same tags as the Overpass queries of PHP/overpass.php
    osmium tags-filter --overwrite -o "$DATA/filtered-$i.osm.pbf" "$file" \
        nwr/amenity=parking,restaurant,fast_food,food_court,college,library,music_school,university,hospital,cinema,theatre \
        nwr/shop nwr/aeroway=aerodrome nwr/railway=station nwr/tourism nwr/leisure nwr/office
    echo "==> Converting to GeoJSON"
    osmium export --overwrite -f geojsonseq -a type,id -x print_record_separator=false \
        -o "$DATA/filtered-$i.geojsonseq" "$DATA/filtered-$i.osm.pbf"
    # Area covered by the file (from its header), used to know where local data can answer
    osmium fileinfo -e -j "$file" > "$DATA/info-$i.json"
    name=$(echo $NAMES | cut -d' ' -f$i)
    echo "$name" > "$DATA/name-$i.txt"
    poly="${file%.osm.pbf}.poly"
    if [ -f "$poly" ]; then cp "$poly" "$DATA/border-$i.poly"; fi
done

echo "==> Loading into MySQL"
php /opt/osm/load.php "$DATA" "$i"
echo "==> Done"
