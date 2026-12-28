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

There are two maps, loaded one at a time: Záskalie (`public/world/`) and Považská Bystrica with Považská Teplá (`public/world/pov/`). Riding out on the main road reloads the page with the other one and carries the save along (`travel` and `arrive` in `main.js`). `town.js` builds the town with detailed blocks only around the player, `jobs.js` holds its jobs and quests, `tools/bake_world.py pov` bakes its map. Add `?map=pov` to start there.

## Credits

- Map data © OpenStreetMap contributors (ODbL), via Overture Maps. Elevation: Mapzen terrain tiles on AWS.
- Bodies: MakeHuman base mesh (CC0). Trees: ez-tree by Dan Greenheck (MIT).
- Textures: Babylon.js Assets (CC BY 4.0, recoloured), ambientCG photos from the Terrain3D demo (CC0), three.js examples (MIT).
- Sounds: CC0 freesound recordings picked from the ESC-50 collection, listed in `public/snd/CREDITS.txt`. Voices: computer-generated with Piper (sk_SK lili, CC0 dataset).
- Engine: three.js (MIT). Fonts: Barlow Condensed and Permanent Marker.

Fan-made. Interiors, people, jobs and pay are made up. Business names in the town only mark real places from the map; none is connected to this game. Not connected to Beta, KuKirin, Fox or any firecracker brand.
