# Villa Tebing

A low poly villa hanging off a Bali cliff, for hanging out with friends in the browser. Type a name, style your character, walk in.

## Run it

```
npm install
npm start
```

Open http://localhost:3000. The terminal also prints an address that works for anyone on the same wifi.

Friends elsewhere need it on a public address. It is one Node process with no database, so any host that runs `npm start` and supports WebSockets works. Set `PORT` if the host asks for it. Run a single instance, because the villa lives in memory.

`render.yaml` sets it up on Render's free plan: push this folder to GitHub, then in Render choose New, Blueprint and pick the repo. The free server sleeps after 15 quiet minutes and takes about a minute to wake.

Add `?room=anything` to the address for a private copy of the villa.

## Where things are

- `server/room.js` who is here, seats, chat, clock, music
- `server/games.js` rules for chess, tic tac toe and Connect 4
- `public/js/house.js` floor plan and rooms; `furniture.js` everything in them
- `public/js/environment.js` cliff, ocean, sky, day and night
- `public/js/avatar.js` and `looks.js` characters and their options
- `public/js/games-ui.js` boards you play on
- `public/js/pool-physics.js` and `pool-view.js` the pool table, for 1, 2 or 4 players
- `public/js/waves.js` sea shape and ramps; `jetski.js` riding; `weather.js` sun, cloud, mist, rain, storms
- `public/js/yard.js` backyard, garage and court; `track.js` kart track and handling; `karts.js` how karts look
- `public/js/hoops-physics.js` and `hoops.js` basketball
- `public/js/maze.js`, `brawl.js` and `boxing.js` rules for the arcade games and the ring, run by `server/arcade.js`; `maze-draw.js` and `brawl-draw.js` draw them, `arcade-ui.js` handles menus, buttons and the ring; `arcade-list.js` lists the cabinets

## Controls

| | Keyboard |
|---|---|
| Walk, jump, use | WASD, Space, E |
| Jet ski | WASD, Shift for full power, E to hop off |
| Kart | WASD, hold Space to drift, R to start a race, E to leave |
| Basketball | E to grab or pass, hold Space and let go in the green, get close to dunk |
| Munch! | WASD or arrows |
| Bali Brawl | A D move, W jump, S crouch, J punch, K kick, L special, hold away to block |
| Boxing | WASD, J jab, K cross, L uppercut, add A or D for hooks, Space guards, Shift + A or D slips |

Phones get a stick and buttons.

### Adding a table game

1. Add its rules (`fresh`, `move`) to `RULES` in `server/games.js` and a table to `TABLES` in `server/room.js`.
2. Place it with `F.gameTable(b, { id, game })` in `house.js`.
3. Draw it in `games-ui.js`: pieces in `drawBoard`, and a method on `GamePanel` named after the game.

## Check it

`npm test` plays the games, runs a server with several players, and walks the whole villa to make sure every room, bed and seat can be reached.
`node tools/bot.js Maya table chess-1 1` sends in a pretend friend. `pool`, `ski 2`, `kart 1` and `cab ring` work too.
