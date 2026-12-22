# Monegi Engine

monegi 3d game engine.

**1.1.0 · MIT · 한국어 에디터 · Three.js + cannon-es**

Sketch a mesh, rig a character, click a part and ask a connected agent to change it. Preview the edit before you commit it. Build a portable browser game or package it for Windows.

## 빠른 시작

Node.js 22 이상과 npm으로 빌드합니다.

```sh
git clone https://github.com/mkseo1012-pixel/monegi-engine.git
cd monegi-engine
npm ci
npm test
npm run build
npm run sample
```

| 파일 | 용도 |
| --- | --- |
| Monegi.html | 기본 WebGL 2 에디터. 브라우저에서 직접 엽니다. |
| Monegi-GPU.html | 실험용 WebGPU 에디터. 지원 어댑터가 없으면 WebGL로 시작합니다. |
| Monegi-Game.html | 산악 코스 수집 게임. 서버 없이 실행할 수 있습니다. |

index.html은 빌드용 템플릿입니다. 작업 내용은 **저장**을 눌러 JSON으로 보관하세요. 새로고침 시 저장하지 않은 변경이 사라집니다.

## 1.1 · Mac, 재질 및 오픈 월드

### macOS

빌드한 Monegi.html을 WebGL 2가 활성화된 Safari 또는 Chrome에서 열면 됩니다. Finder용 패키지는 Apple Silicon과 Intel용 런처를 하나의 Universal 2 실행 파일로 묶습니다. 앱은 포함된 HTML을 기본 HTML 뷰어로 엽니다. 브라우저를 별도로 내장하지 않습니다. 배포본은 Apple 개발자 서명과 공증을 받지 않았습니다. 앱 실행을 허용하지 않는 컴퓨터에서는 ZIP 안의 HTML을 브라우저에서 직접 여세요.

```sh
npm run build
npm run world
python3 macos.py
python3 macos.py Monegi-World.html
```

패키지는 dist에 생성됩니다. macOS에서 소스 빌드 시 Apple clang과 Python 3가 필요합니다. 기본 로컬 서명 대신 MAC_SIGN_IDENTITY로 개발자 서명 ID를 지정할 수 있습니다. 다른 환경에서 교차 컴파일할 때는 Zig 0.13.0을 PATH에 넣거나 ZIG로 경로를 지정하세요.

### 고해상도 모델 및 조명

- **GLB 가져오기**에서 삼각형으로 구성된 정적 모델을 엽니다. 버퍼와 이미지가 모두 내장된 비압축 GLB를 사용하세요. 파일당 32 MB, 20만 삼각형, 64개 메시까지 허용합니다. 각 부분은 독립 객체로 변환됩니다. 다른 장면과 겹치면 가져오기 전에 비우기를 누르세요.
- 기본색, 노멀, 거칠기, 금속성 맵은 오른쪽 표면 질감에서 각각 PNG, JPEG 또는 WebP로 지정합니다. 개별 이미지 제한은 8 MB, 한 변 4096px입니다. GLB에서 읽은 이미지는 최대 2048px로 변환합니다. 주 UV만 사용하며 원본 계층, 투명도, 확장 재질, 외부 리그, 애니메이션을 가져오지 않습니다.
- **HDR 조명**은 Radiance RGBE .hdr 파일을 환경 반사와 배경에 사용합니다. 최대 24 MB 및 4096×2048입니다. 노출을 조정한 뒤 JSON이나 게임 HTML로 저장하세요. 이미지가 장면에 포함되므로 파일 용량이 커질 수 있습니다.
- **헤어라인 금속**과 **석재** 프리셋은 외부 파일 없이 표면색과 거칠기, 노멀 맵을 생성합니다. 로켓은 기본 도장에 맵을 적용합니다.

### 구역별 로딩

1. 왼쪽 **오픈 월드**에서 예제를 열거나 기존 장면의 **스트리밍 켜기**를 누릅니다. 일반 산악 지형과 스트리밍 지형은 따로 사용하세요.
2. 시드, 표시 거리, 밀도를 지정하고 X/Z 좌표로 이동합니다. 배치 메뉴에서 소나무·바위·수집품을 골라 지면을 클릭하세요. 배치 지우기는 4m 이내에서 직접 놓은 항목 하나를 제거합니다. 자동 생성물은 밀도와 시드로 조절합니다.
3. 실행 후 WASD나 드래그로 이동하고 왼쪽 Shift로 가속합니다. 오픈 월드 샘플은 숲길을 따라 노란 수집품 12개를 모으는 게임입니다. 같은 실행 중에 먼 곳으로 이동했다 돌아와도 수집 기록이 유지됩니다. R로 초기화합니다.
4. 장면 전체는 JSON으로 저장하거나 게임 빌드를 사용하세요. GLB 내보내기에는 편집 객체만 들어갑니다. 스트리밍 지형, 자동 생성물과 배치 레이어는 게임 런타임에서 복원됩니다.

한 구역의 크기는 64×64m입니다. 플레이어 또는 편집 카메라의 중심을 따라 9, 25, 49, 81개 구역만 유지하고 지형과 나무에 거리별 해상도를 적용합니다. 소나무와 바위는 구역별 인스턴싱으로 그립니다. 배치 데이터는 메모리에 두고 구역 진입 시 메시를 생성합니다. 디스크나 네트워크에서 임의의 레벨을 비동기로 읽는 시스템은 포함하지 않습니다.

편집 객체는 512개, 별도 배치 레이어는 10만 항목까지 검증합니다. 이 값은 형식상 제한입니다. 복잡한 모델이나 많은 수집품을 한 구역에 집중시키면 프레임이 떨어질 수 있습니다. 초기 테스트는 배치 10만 항목을 여러 구역에 분산하고 구역 수와 수집 기록을 확인합니다. 프레임 속도를 보장하지 않습니다. 화면 왼쪽 위는 활성 구역과 배치 수를 표시하며, 아래 삼각형 통계는 편집 객체만 집계합니다.

### 에이전트와 대규모 배치

첫 번째 객체의 region에 월드 설정과 배치 레이어를 보관합니다. 신뢰하는 스크립트에서 아래 예제처럼 명령을 한 번에 제출할 수 있습니다. 좌표·종류·배율·회전 순서이며 회전은 라디안입니다. gem은 좌표만 사용합니다.

```js
const [anchor] = monegi.read()
const props = Array.from({length: 10000}, (_,i) =>
  [(i%100)*12, Math.floor(i/100)*12, i%5 ? "pine" : "rock", 1, i%6])
monegi.run({op:"set", id:anchor.id, values:{
  region:{seed:61,radius:2,density:12,props},light:"day"
}})
console.log(monegi.stats())
```

## Agent로 클릭한 대상 수정하기

1. 상단 **✦ Agent**를 열고 화면에서 모델을 클릭합니다. 로켓은 맞힌 면의 재질 그룹이 선택됩니다. 같은 재질을 공유하는 모든 면이 바뀝니다. 목록에서 선택하거나 드롭다운에서 **전체 모델**을 고르면 전체 크기와 위치도 바꿀 수 있습니다.
2. 내장 명령으로 창을 선택하고 “파란색 금속으로 바꿔줘”를 입력해 보세요. 전체 모델에서는 “20% 키워줘”, “오른쪽으로 2”, “45도 회전”을 시험할 수 있습니다. 내장 모드는 규칙 기반입니다.
3. **변경 미리보기**로 모델과 수정 값을 확인하고 **적용** 또는 **취소**를 선택합니다. 적용 후에도 ↶ 로 복원할 수 있습니다.

### 외부 에이전트 연결

로컬 연결을 먼저 확인하려면 저장소 폴더에서 아래 명령을 실행합니다.

```sh
npm run agent
```

Agent 패널의 **외부 에이전트 · HTTP**에서 터미널에 표시된 주소와 페어링 코드를 입력하고 **연결**을 누릅니다. 브리지는 127.0.0.1에서만 수신합니다. 포트 기본값은 4973이며 MONEGI_PORT로 변경할 수 있습니다. 브리지를 재시작하면 코드가 바뀝니다. 브라우저에서 로컬 네트워크 권한을 요청할 수 있습니다. 종료하려면 연결을 끊고 터미널에서 Ctrl+C를 누릅니다.

모델을 지정하지 않은 브리지는 연결 테스트용 규칙 기반 응답을 돌려줍니다. 실제 언어 모델은 실행 중인 Chat Completions 호환 서비스의 전체 엔드포인트와 해당 모델 이름으로 설정합니다. 아래 PowerShell 예시에서 주소와 이름을 사용하는 서비스에 맞게 바꾸세요.

```powershell
$env:MODEL_URL = "http://127.0.0.1:11434/v1/chat/completions"
$env:MODEL_NAME = "your-installed-model"
npm run agent
```

인증이 필요하면 MODEL_TOKEN을 브리지 프로세스의 환경 변수로만 제공합니다. 에디터에는 브리지 페어링 코드만 입력하세요. 원격 서비스를 사용할 때는 신뢰하는 HTTPS 주소를 이용하세요. 에디터는 선택 대상의 ID, 종류, 해당 속성과 지시문을 보냅니다. 브리지는 이 정보를 지정한 모델 서비스에 전달합니다. 프로젝트 파일과 게임 빌드에는 연결 정보가 들어가지 않습니다.

### 직접 만든 에이전트

HTTPS 또는 로컬 HTTP 서버로도 직접 연결할 수 있습니다. JSON POST, CORS preflight 및 선택적 Bearer 인증을 지원해야 합니다. 연결 시 `{"op":"ping"}`에 `{"name":"My agent"}`로 응답하세요. 편집 요청 예시는 아래와 같습니다.

```json
{"op":"edit","target":{"id":"Nova 01","type":"Rocket","part":"유리·엔진","values":{"color":"#102239","metal":0.75,"rough":0.16}},"instruction":"파란색 금속으로"}
```

```json
{"changes":{"color":"#2675ff","metal":0.95,"rough":0.2}}
```

선택 부품은 color, metal, rough만 수정할 수 있습니다. 전체 모델은 이동, 축별 회전과 크기, 재질, 스케치 두께, 기존 뼈대의 포즈를 지원합니다. 응답에서 객체를 추가하거나 삭제하거나 코드를 실행할 수 없습니다. JSON 패널은 별도의 수동 일괄 편집 도구입니다.

## 제작 흐름

- **모델링** · 스케치 → 3D에서 교차하지 않는 한 획으로 외곽선을 그린 뒤 돌출합니다. 회전체는 중심선 오른쪽에 아래부터 위로 단면을 그립니다. 먼저 모델을 선택하고 왼쪽 조각 메뉴에서 브러시, 정점, 삼각면을 선택합니다. 음수 강도로 누르거나 양수로 당깁니다. 선택 모드로 돌아오면 다시 카메라를 돌릴 수 있습니다.
- **리깅** · 인체 버튼은 15관절 T자 모델을 생성합니다. 인체 맞춤은 정면 T자 자세의 비율에 뼈대를 맞춥니다. IK의 X와 Y는 어깨나 골반에서 손발까지의 로컬 상대 좌표입니다. 일반 자동 리깅은 세로로 최대 10개 관절을 배치합니다.
- **애니메이션** · 0초에 키를 추가하고 시간을 이동한 뒤 관절을 조정하고 두 번째 키를 추가합니다. ▶로 재생합니다. 포즈 키는 JSON과 GLB에 포함됩니다. 동작 보기의 임시 흔들림은 저장되지 않습니다.
- **환경** · 산악 지형은 256×256 크기에 시드로 생성됩니다. 스튜디오, 맑은 낮, 해질녘, 달빛 중 하나를 선택합니다.
- **게임** · 산악 게임 샘플에서 실행을 누릅니다. WASD, 방향키 또는 드래그로 갈색 벽을 뚫고 빨간 위험물을 피하며 노란 수정 5개를 모으세요. R은 재시작입니다. 게임 빌드로 현재 장면을 독립 HTML로 저장합니다.

| 역할 | 동작 |
| --- | --- |
| Player | 한 장면에 한 명, 수평 이동 |
| Pickup / Hazard | 수집 / 접촉 시 실패 |
| Wall / Prop | 고정 충돌체 / 장식 |
| Rigid / Breakable | 중력과 충돌 / 충격 시 여덟 조각으로 분해 |

## Windows x64

Zig 0.13.0의 zig를 PATH에 두거나 ZIG 환경 변수에 실행 파일 경로를 넣습니다. 빌드된 HTML을 아래처럼 포장합니다.

```sh
npm run windows
node windows.js Monegi-Game.html
```

dist 폴더에 에디터와 게임 실행 파일이 만들어집니다. 각 실행 파일은 내장 HTML을 LocalAppData의 MonegiEngine 폴더에 쓰고 Program Files에 설치된 Edge 또는 Chrome의 앱 창을 엽니다. 브라우저 엔진을 포함하지 않습니다. 서명되지 않은 빌드입니다. 소스에서 직접 빌드하거나 HTML을 사용해도 됩니다.

## CLI and plugins

```sh
node cli.js > scene.json
node cli.js scene.json example.json > edited.json
node cli.js edited.json
```

Load edited.json in the editor. stdout is JSON. Errors go to stderr. A failed batch leaves the original scene intact.

```js
monegi.run([{op:"add", id:"Stem", type:"Box", values:{sy:2, sx:0.2, bones:6, x:3}}])
monegi.use("lift", (scene, dy) =>
  scene.map(({id,y}) => ({op:"set", id, values:{y:y+dy}})))
monegi.invoke("lift", 0.5)
```

Register only trusted JavaScript. The command set includes add, set, remove and clear. See core.js for validated fields and defaults, agent.js for selection limits and bridge.js for the optional model adapter.

## 버전별 변경

| 버전 | 추가 기능 |
| --- | --- |
| 0.2 | 정점·면 편집, 조각 브러시 |
| 0.3 | 인체 리깅, 양팔·다리 IK, 키프레임 |
| 0.4 | 강체, 충돌, 파괴 |
| 0.5 | 클릭 선택, 외부 에이전트 연결, 변경 검토 |
| 0.6 | 광원 프리셋, 산악 지형, 실험용 WebGPU |
| 0.7 | GLB 관절 애니메이션 내보내기 |
| 0.8 | 산악 게임, 미니맵 |
| 0.9 | 변경되지 않은 메시 재사용 및 좁은 화면 조정 |
| 1.0 | Windows 앱 패키징, 게임 빌드, 연결 테스트 |
| 1.1 | macOS 런처, PBR 이미지, HDR, 정적 GLB, 구역별 지형과 배치 |

## 범위와 제약

경량 3D 편집기와 수집 게임 런타임입니다. 최대 512개 편집 객체, 지형 2개, 모델당 조각 300회, 포즈 트랙 10초를 지원합니다. 인체 맞춤은 관절을 자동 인식하지 않으며 IK와 관절 회전은 XY 평면 기준입니다. 스케치에 정점이 드물면 조각이 거칠 수 있습니다. 스트리밍 모드에서 플레이어의 표시 높이는 지형을 따릅니다. 강체 물리 바닥은 Y=-2 평면이고 자동 생성된 나무와 바위에는 충돌체가 없습니다. 파괴는 상자 파편으로 근사합니다. 대규모 멀티플레이 서버, 범용 게임 스크립트 편집, 분산 물리 시뮬레이션은 지원하지 않습니다. WebGPU에 문제가 있으면 기본 HTML을 사용하세요.

## License

[MIT](LICENSE). The bundled editor and game include the Three.js MIT and cannon-es license notices. Run npm test and npm run build before proposing changes.
