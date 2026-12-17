# Uno Counter

A simple scoreboard for keeping Uno scores at the table. It runs in the browser, works well on phones, and needs no install or account.

**Play:** https://incognitamus-works.github.io/uno-counter/

## Features

- English and Bosnian, switched with the flags on the start screen
- Up to 10 players, with a score limit you choose (default 501)
- Tap the winner's name each round: they get a deduction you choose (default −20), and totals can go negative
- The Players panel shows the average score of all players, handy for setting a new player's starting points
- Players stay sorted by total, highest first
- A Detail view with standings, wins and every round's scores
- A Game Over screen showing who lost, who has the lowest points and who has the most wins
- Undo the last round, rematch with the same players, or start a new game
- The game is saved in the browser, so closing the tab or browser doesn't lose it

## Run locally

It's plain HTML, CSS and JavaScript with no build step. Serve the folder and open it:

```sh
python -m http.server 5173
```

Then go to http://localhost:5173.
