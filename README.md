<div align="center">

# Mountain Drive

A 3D driving game that runs in your browser, alone or live with friends.

**[Play now](https://andrei1000z.github.io/drum-de-munte/)** · [Windows app](https://github.com/andrei1000z/drum-de-munte/releases/latest/download/DrumDeMunte-Setup.exe)

<img src="docs/car.jpg" alt="Red sports car on a mountain road at night" width="860">

</div>

## What's inside

- **Physics at 240 Hz**: raycast suspension, tire grip, V8 engine, 8-speed automatic, body panels that dent where they are hit
- **Live multiplayer**: direct browser-to-browser connection, no account, with traffic, people and animals shared by everyone
- **Racing autopilot**: finds its own racing line, brakes for corners and overtakes traffic
- **Eight games**: loot runs, police chases, races, drift duels, deliveries and more
- **Night and day, rain, reflections and temporal upscaling**, tuned to run on integrated graphics

<img src="docs/drive.jpg" alt="Autopilot driving at 164 km/h" width="860">

## Play together

Open the same page on two devices on the same wifi and you connect automatically. To play from different places, press **Copy invite link** on the start screen and send it.

## Controls

| Key | Action | | Key | Action |
|---|---|---|---|---|
| `W` `A` `S` `D` | Drive or walk | | `P` | Autopilot |
| `Space` | Handbrake, jump | | `J` | Games and garage |
| `E` | Get in or out | | `C` | Camera |
| `R` | Repair | | `M` | Map |
| `F` / `H` | Lights / horn | | `N` | Nitro |
| `G` | Graphics quality | | `L` + `K` | Rocket car, 10,000 km/h |

On phones you get a joystick and pedals.

## Run it locally

```sh
git clone https://github.com/andrei1000z/drum-de-munte
cd drum-de-munte
python3 -m http.server 8000
```

Then open http://localhost:8000. There is nothing to install or build.

## Code

Plain JavaScript modules and [three.js](https://threejs.org). The current version is in `v/<version>/`. Code comments are in Romanian.

| File | What it does |
|---|---|
| `world.js` | Main loop, camera, input, traffic |
| `car.js`, `motor.js`, `sport.js`, `tabla.js` | Car physics, engine, model, dents |
| `terrain.js`, `nature.js`, `copaci.js`, `decor.js` | Mountains, sky, water, trees, roadside |
| `net.js`, `sinc.js`, `p2p.js` | Multiplayer, motion prediction, connection |
| `autopilot.js` | Racing line, speed planning, overtaking |
| `joc.js`, `radar.js`, `rampe.js` | Games, speed cameras, jumps |
| `post.js`, `umbre.js`, `sonde.js`, `lumini.js` | Image pipeline, shadows, reflections, lights |

## License

The game code is open source under the [MIT License](LICENSE). The third-party assets below keep their own licenses.

## Credits

- Car: "Car Concept", © Khronos Group and Darmstadt Graphics Group, based on a CC0 model by UnityFan, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified: parts regrouped and simplified, logos removed. [Original](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept)
- Trees: [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT)
- People and animals: Microsoft Rocketbox (MIT)
- Textures: Poly Haven (CC0)
- three.js and PeerJS (MIT), Barlow Condensed font (OFL)
