# Combat mechanics data attribution

TACTICIAN uses selected EN client facts from [AzurLaneTools/AzurLaneLuaScripts](https://github.com/AzurLaneTools/AzurLaneLuaScripts), including equipment names and restrictions at `410061ec19cede65943ee5dc46422de6521c8830`, timing at `73f1cd5d60587359bf64c53460d425dce960c874` and progression at `9157783ef9c9ddb502f1defe398be84377f2d641`. See the [timing ledger](docs/reconciliation/timing-sources.json), [equipment record](docs/reconciliation/tactician-plan.md) and [progression record](docs/reconciliation/tactician-progression.md). No client scripts are distributed with the app.

The extracted records in data/combat-source.json and generated src/combat-data.js derive from Lars (MrLar) K.'s AzurLaneData, preserved at Linuxxy0/AzurLaneData-2026-5-2-16-08-11, commit 3deb898433a03ed3d7d7ff877f0d1a9b505dfd44.

Azur Lane and its game assets remain the property of Manjuu, Xiamen Yongshi and Yostar Inc. The dataset license does not grant ownership of game art or publisher endorsement. No new artwork is copied by this release.

MIT License

Copyright (c) 2024 Lars (MrLar) K.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


## Research ship factual records (v0.8.8)

Research series, mission identifiers, functional objectives, time gates, progression attributes, weapon-slot effects, Fate-stage identifiers and functional skill descriptions are selected factual references to EN game-client data, pinned at AzurLaneTools/AzurLaneLuaScripts commit 3fb6befa2f969bd879de2341cdf41a571852a95f. No root LICENSE was found there; no open-source license or redistribution right for its client code is claimed. Full client scripts and descriptive flavor text are not included. Development milestone descriptions use the existing MIT MrLar-derived snapshot attribution above. Original AVALON SVG research ornaments contain no REGAL graphics or game character art. See docs/RESEARCH_SHIPS.md for exact source paths, hashes and limitations.

## Operation FORGE

AVALON uses a compact factual extract of Gear Lab recipes, costs, weapon properties, mount restrictions, augment skills and ship slot types from the [pinned EN client tables](https://github.com/AzurLaneTools/AzurLaneLuaScripts/tree/73f1cd5d60587359bf64c53460d425dce960c874/EN). Game data, names and artwork belong to their respective rights holders. The five December augment icons and Le Terrible META’s shipyard portrait and painting are original game images hosted by the Azur Lane Wiki. The EN client supplies the ship’s identity, starting values, skills and limit breaks. The [FORGE ledger](docs/reconciliation/forge.md) lists the wiki revisions for recipes, port supplies, daily raids and augments, the publisher notices and matching numeric IDs. AVALON supplies the route calculations and summaries.
