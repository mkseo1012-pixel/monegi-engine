# monegi-engine
monegi 3d game engine.

**Monegi Engine 0.1 · MIT · WebGL 2 · 한국어 에디터**

Draw a silhouette, bend it with a weighted skeleton, and turn the scene into an offline browser game. The editor and command-line tools share one scene format. Built on Three.js.

## 시작하기

Node.js 22 이상과 npm을 준비한 뒤 실행하세요.

```sh
git clone https://github.com/mkseo1012-pixel/monegi-engine.git
cd monegi-engine
npm ci
npm test
npm run build
```

생성된 **Monegi.html**을 WebGL 2 지원 브라우저에서 엽니다. 빌드가 끝나면 서버나 인터넷 연결 없이 실행됩니다. index.html은 빌드용 원본입니다.

## 첫 게임 만들기

1. **실행**을 눌러 로켓을 조종합니다. WASD, 방향키 또는 화면 드래그로 수정 5개를 모으세요. R로 재시작하고 편집으로 돌아옵니다.
2. **스케치 → 3D**에서 교차하지 않는 외곽선을 한 획으로 그린 뒤 **입체로 돌출**을 선택합니다. 양 끝은 자동으로 연결됩니다. 두께는 오른쪽에서 변경합니다. 컵이나 병은 중앙축 오른쪽에 아래에서 위로 단면을 그리고 **회전체**를 누릅니다.
3. **자동 리깅**을 누르고 관절 수와 각도를 조정합니다. 뼈대 표시와 동작 보기로 변형을 확인합니다. 동작 보기는 미리보기이며 저장되는 값은 수동 포즈입니다.
4. 새 모델의 역할을 Player로 바꾸면 기존 로켓은 Prop으로 전환됩니다. 로켓을 지우거나 옆으로 옮긴 뒤 Pickup, Wall, Hazard를 배치하세요. 바닥은 Y = -2이고 이동과 충돌은 XZ 평면에서 처리됩니다.
5. **저장**으로 편집 가능한 JSON을 보관하세요. **GLB**는 모델과 스킨을, **게임 빌드**는 독립 실행형 HTML을 내보냅니다. 새로고침 전에 저장하세요.

| 화면 조작 | 기능 |
| --- | --- |
| 좌클릭 / 목록 더블클릭 | 선택 / 초점 맞추기 |
| 좌측 드래그 / 우측 드래그 / 휠 | 궤도 회전 / 화면 이동 / 줌 |
| 이동 · 회전 · 크기 | 축 핸들로 변환 |
| ↶ / ↷ | 실행 취소 / 다시 실행 |

## Agent interface

Run a batch without a browser. stdout is JSON. Errors go to stderr and set a nonzero exit status.

```sh
node cli.js > scene.json
node cli.js scene.json example.json > edited.json
node cli.js edited.json
```

Open edited.json in the editor. The Agent panel accepts the same command array as example.json. No model account or API key is required. The editor does not host an LLM.

```js
// Browser console or trusted integration
const snapshot = monegi.read()
monegi.run([
  {op:"add", id:"Stem", type:"Box", values:{sy:2, sx:0.2, bones:6, x:3}},
  {op:"set", id:"Stem", values:{pose:[0,15,10,0,-10,0]}}
])
monegi.use("lift", (scene, dy) =>
  scene.map(({id,y}) => ({op:"set", id, values:{y:y+dy}})))
monegi.invoke("lift", 0.5)
```

Commands are add, set, remove (by id), and clear. A failed batch leaves the original scene intact. IDs use ASCII letters, digits, spaces, underscores or hyphens. Use unique IDs. The scene supports up to 128 entries. Only register trusted JavaScript plugins. The JSON panel processes data only.

- Types are Rocket, Box, Sphere, Ring, Crystal, Sketch and Vase. Sketch and Vase require 3–256 local [x,y] points.
- Transforms use x/y/z, rx/ry/rz in degrees and sx/sy/sz. Materials use hex color, metal and rough in [0,1].
- Set bones to 0–10 and pose to joint angles in degrees. See core.js for defaults and validation.
- Roles are Prop, Player, Pickup, Wall and Hazard. Use one Player for game export.

## Scope and contributions

This early prototype uses a vertical bone chain, two weights per vertex and approximate circular collisions. Sparse silhouettes may bend unevenly. It has no humanoid IK, general rigid-body simulation, animation timeline or external model importer. Large scenes can be slow because edits rebuild the scene. The runtime currently targets collection games.

Run npm test and npm run build before submitting a patch. For editor changes, test sketching, rigging, undo, JSON round trips and a standalone game export. Include browser and reproduction steps in issues.

## License

[MIT](LICENSE). The bundled editor and exported games include the Three.js MIT notice.
