# Bad Boys

A 3D browser game about a teenager in Záskalie, Slovakia. Wake up, ride a Beta RR 50 or a KuKirin G2 through Manínska gorge to school, troll the teachers, go home, pack the backpack and cause trouble around the village.

## Run it

    npm install
    npm run dev      # play at the printed address
    npm run build    # writes the site to docs/, which GitHub Pages serves

## Where things are

- `src/`: the game (three.js). `vehicle.js` is the suspension and riding physics, `school.js` the lessons, `missions.js` the village jobs.
- `public/`: baked map, textures, models.
- `tools/`: scripts that made those files. `bake_world.py` map, `textures.py`, `people.py`, `blender/` bikes and car (Blender Python). `tools/test/physics.mjs` checks the riding physics.

## Credits

- Map data © OpenStreetMap contributors (ODbL), via Overture Maps. Elevation: Mapzen terrain tiles on AWS.
- Bodies: MakeHuman base mesh (CC0). Trees: ez-tree by Dan Greenheck (MIT).
- Textures: Babylon.js Assets (CC BY 4.0, recoloured), ambientCG photos from the Terrain3D demo (CC0), three.js examples (MIT).
- Engine: three.js (MIT). Fonts: Barlow Condensed and Permanent Marker.

Fan-made. Interiors and people are made up. Not connected to Beta or KuKirin.
