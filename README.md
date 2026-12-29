# Bad Boys

A 3D browser game about a teenager in Záskalie, Slovakia. Wake up, ride a Beta RR 50 or a KuKirin G2 through Manínska gorge to school, troll the teachers, go home, pack the backpack and cause trouble around the village.

## Run it

    npm install
    npm run dev      # play at the printed address
    npm run build    # writes the site to docs/, which GitHub Pages serves

## Where things are

- `src/`: the game (three.js). `vehicle.js` is the suspension and riding physics, `school.js` the lessons, `missions.js` the village jobs, `shop.js` the bumweb shop and upgrades, `bins.js` the exploding bins, `roads.js` the road surface and furniture, `lines.js` all Slovak dialogue, `audio.js` sounds, `post.js` and `sunlight.js` the lighting.
- `public/`: baked map, textures, models.
- `tools/`: scripts that made those files. `bake_world.py` map, `textures.py`, `people.py`, `blender/` bikes and car (Blender Python), `helmet.py`, `road_tex.py`, `sounds.py`, `voices.py`. `tools/test/physics.mjs` checks the riding physics.

There is one map (`public/world/`, 10.8 x 7 km): Záskalie, the gorge, Považská Teplá and Považská Bystrica. `village.js` builds Záskalie in detail, `town.js` builds everything else with detailed blocks only around the player, `jobs.js` holds the town jobs and `work.js` joins them with the village missions. `tools/bake_world.py` bakes the map; run `tools/bake_homes.py` after it, which finds the houses the player's home can replace (`homes.json`). `homesite.js` puts the home on the picked plot; `?house=N` tries one. `net.js` is the multiplayer: a room code, PeerJS to connect, the room's owner passes the messages on. `?peerport=N` uses a local PeerServer for testing.

## Credits

- Map data © OpenStreetMap contributors (ODbL), via Overture Maps. Elevation: Mapzen terrain tiles on AWS.
- Bodies: MakeHuman base mesh (CC0). Trees: ez-tree by Dan Greenheck (MIT).
- Textures: Babylon.js Assets (CC BY 4.0, recoloured), ambientCG photos from the Terrain3D demo (CC0), three.js examples (MIT).
- Sounds: CC0 freesound recordings picked from the ESC-50 collection, listed in `public/snd/CREDITS.txt`. Voices: computer-generated with Supertonic 3 (code MIT, model OpenRAIL-M, Supertone Inc.) and shaped with the WORLD vocoder; no real person is imitated.
- Engine: three.js (MIT). Fonts: Barlow Condensed and Permanent Marker.

Fan-made. Interiors, people, jobs and pay are made up. Business names in the town only mark real places from the map; none is connected to this game. Not connected to Beta, KuKirin, Fox or any firecracker brand.

Update 5: `src/bikeshop.js` is Bum Bike, the made-up shop in town (plot in `SHOP`, `src/homesite.js`), `src/paint.js` resprays bikes, and `CARS_ON_MAIN` in `src/npc.js` switches traffic on the main roads on or off.

Explosions live in `src/blast.js` (look and force). Their flipbook is a 3D fire simulation: `python3 tools/bake_blast.py 120` writes `public/fx/`.

## Bikes

Every bike and scooter is one entry in `SPEC` (`src/vehicle.js`) plus `public/models/<id>.glb` and `pic_<id>.webp`. The player has two places, `beta` (petrol) and `scooter` (electric); `Vehicle.dress(id)` puts a model on one of them. `game.own` lists the models owned, `game.cur` the one in each place, `game.ups` the fittings per model. Models come from `tools/blender/{beta,moto,scooter}.py`, pictures from `thumbs.py`. Add new ids at the end of `SPEC` or raise `VER` in `src/net.js`, because players send each other the index.

## Looks, admin and school

- `src/style.js` is the customization studio, `src/paint.js` holds the colours, patterns and finishes and dresses bikes (`dressBike`) and riders (`dressRider`). Looks are saved in `game.sty` (per model) and `game.fit` (rider) and are sent to friends.
- `src/admin.js` is the F4 menu. Only a salted hash of the password is stored (`src/adminkey.json`). Change it with `printf '%s' 'new password' | node tools/admin-password.mjs`, then build. It all runs in the player's browser, so it keeps players out but is not real security.
- `src/school.js`: 16 classroom pranks (4 a day), corridor pranks in the break, and a second lesson that rotates between history, PE and chemistry.
