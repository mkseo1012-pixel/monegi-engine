# Monegi Native 2.1

Monegi Native는 C11로 구현한 OpenGL 및 CPU 렌더러와 소규모 수집 게임 플레이어입니다. 실행할 때 브라우저와 JavaScript 엔진을 사용하지 않습니다. 웹 편집기의 **Native · MNG ↓** 버튼은 현재 카메라와 보이는 메시를 scene.mng 파일로 내보냅니다.

## 실행

다운로드한 패키지의 native 폴더에 예제 scene.mng가 있습니다. 다른 장면은 파일 이름을 인자로 넘깁니다.

| 운영체제 | 대화형 실행 | 창 없이 BMP 생성 |
| --- | --- | --- |
| Windows x64 | `Monegi.exe scene.mng` | `Monegi.exe scene.mng out.bmp` |
| macOS 12+ Intel / Apple Silicon | `./monegi-mac scene.mng` | `./monegi-mac scene.mng out.bmp` |
| Linux x64 | `./monegi-linux scene.mng` | `./monegi-linux scene.mng out.bmp` |

Windows는 Win32와 WGL 또는 GDI를 사용합니다. Mac과 Linux의 대화형 창에는 별도 SDL2 런타임이 필요합니다. macOS에서는 libSDL2.dylib, Homebrew의 표준 라이브러리 경로 또는 /Library/Frameworks/SDL2.framework에서 찾습니다. 기본 CPU BMP 출력에는 SDL2가 필요 없습니다. 바이너리는 개발자 서명 및 Apple 공증 없이 제공됩니다.

- WASD로 이동하고 Q와 E로 회전합니다. Z와 X로 확대하거나 축소합니다. R은 초기화, Esc는 종료입니다.
- 상단 막대는 수집 진행률입니다. 위험물에 닿으면 붉은색으로 바뀝니다. 플레이어가 없으면 카메라가 이동합니다.
- 파일 출력 시 네 번째 인자로 입력 문자열을 지정할 수 있습니다. 예를 들어 `./monegi-linux scene.mng moved.bmp wwwwwwwwwwwwwwwwwwwwwwww`는 기본 예제에서 앞쪽 수정을 획득한 상태로 BMP를 만듭니다.

## 그래픽 설정과 성능 확인

기본 대화형 모드는 OpenGL 3.3 이상을 시도하고 초기화 실패 시 CPU로 전환합니다. Mac은 OpenGL 4.1 코어 컨텍스트를 요청합니다. 창 제목과 터미널에 드라이버 이름이 나옵니다. llvmpipe 등은 소프트웨어 드라이버입니다. MONEGI_RENDERER=gpu는 OpenGL 경로를 강제하며 실패하면 종료합니다. cpu로 지정하면 기존 렌더러를 사용합니다. BMP 저장은 기본적으로 CPU이고 gpu를 지정하면 숨겨진 창에서 OpenGL 결과를 읽습니다.

압축을 푼 native 디렉터리에서 아래 명령으로 240프레임을 측정할 수 있습니다. 창에 표시하는 시간, 파일 읽기와 초기 업로드를 제외하고 마지막 GPU 작업이 끝날 때까지 기다립니다. 실행 중 보이는 FPS와 다를 수 있습니다.

```sh
# macOS
MONEGI_BENCH=1 ./monegi-mac scene.mng
# Linux
MONEGI_BENCH=1 ./monegi-linux scene.mng
```

```powershell
# Windows PowerShell
$env:MONEGI_BENCH="1"
.\Monegi.exe scene.mng
Remove-Item Env:MONEGI_BENCH
```

정점과 재질은 첫 로드 시 하나의 GPU 버퍼로 보내고 CPU의 원본 삼각형 메모리를 해제합니다. 플레이어 이동은 셰이더에 전달합니다. 두 렌더러 모두 실제 정점으로 계산한 객체와 128개 삼각형 단위의 경계 상자를 사용해 화면 밖 범위를 제외합니다. GPU는 연속 범위를 병합해 한 번의 glMultiDrawArrays 호출로 그립니다.

## 빌드와 검증

Node.js 의존성을 설치한 후 Python 3와 Zig 0.13.0을 준비하고 `npm run native`를 실행하세요. ZIG 환경 변수에 Zig 경로를 지정할 수 있습니다. dist/native에 세 플랫폼용 바이너리와 기본 장면이 생성됩니다.

Linux에서 현재 플랫폼만 빌드하려면 다음 명령을 사용하세요.

```sh
cc -std=c11 -O3 native.c -o monegi -lm -ldl
node native-scene.js --demo demo.mng
./monegi demo.mng preview.bmp
python3 native-check.py ./monegi
# SDL2 offscreen 및 OpenGL 지원 Linux
node native-scene.js
python3 gpu-check.py ./monegi
# 기본 예제와 화면 밖에 메시 24개를 추가한 장면으로 CPU 성능 비교
mkdir -p /tmp/monegi20
git show 1a09c12:native.c > /tmp/monegi20/native.c
git show 1a09c12:window.h > /tmp/monegi20/window.h
python3 bench.py /tmp/monegi20 .
```

`node native-scene.js edited.json level.mng`는 JSON의 편집 객체를 변환합니다. 현재 표시된 지형과 수면까지 포함하려면 브라우저의 MNG 버튼을 사용하세요.

### Linux x64 CPU 측정 예시

같은 C 컴파일러와 최적화 옵션으로 960×540에서 시점을 돌리며 40프레임씩 5회 측정한 중앙값입니다. 파일 로드와 창 표시는 제외했습니다. 샘플 픽셀 체크섬은 두 버전에서 일치했습니다.

| 장면 | 2.0 | 2.1 |
| --- | ---: | ---: |
| 기본 17,632개 삼각형 | 7.51 ms | 6.05 ms |
| 화면 밖 복제 24개 포함 439,840개 삼각형 | 26.11 ms | 5.45 ms |

두 번째 장면은 가시성 검사를 위해 대부분의 삼각형이 화면 밖에 있도록 구성했습니다. 수치는 실행 환경에 따라 달라지며 하드웨어 GPU 성능을 나타내지 않습니다. Linux Mesa llvmpipe에서 OpenGL 출력과 CPU 출력을 비교했고 Windows 및 Mac은 교차 빌드만 확인했습니다.

## 지원 범위

원근 투영, 근평면 클리핑, 깊이 버퍼, 원근 보정 노멀 보간, 확산광과 반사광, 거리 안개를 계산합니다. OpenGL은 창 크기에 맞춰 렌더링하며 CPU와 BMP는 960×540입니다. 플레이어와 수집품, 위험물, 벽, 부서지는 물체는 수평 원형 충돌로 근사합니다. 물리 시뮬레이션은 웹 버전과 다릅니다.

내보내기는 정적 스냅샷입니다. 스킨 포즈의 정점 위치는 반영하지만 스킨 노멀과 관절 애니메이션은 재생하지 않습니다. 장면의 기본색과 거칠기를 사용합니다. 웹용 PBR 이미지, 하늘, 투명도, 인스턴싱 식생, 구역 교체, 동적 날씨, NPC, 규칙, 네트워크는 웹 런타임에서 실행하세요. 네이티브에서 파괴 연출은 물체를 숨기는 방식입니다.

## 바이너리 규격

모든 값은 little endian입니다. float는 IEEE 754 32비트입니다. 파일당 최대 메시 4,096개, 전체 삼각형 1,500,000개입니다.

| 구조 | 크기 | 필드 순서 |
| --- | --- | --- |
| 헤더 | 32 B | ASCII MNG2, uint32 메시 수, float3 카메라 위치와 목표점 |
| 객체 | 24 B | uint32 역할과 삼각형 수, float3 중심, float 반경 |
| 삼각형 | 88 B | 정점별 float3 위치와 노멀 3쌍, float3 선형 RGB, float 거칠기 |

객체 헤더 다음에 해당 개수의 삼각형이 나옵니다. 역할은 0부터 Prop, Player, Pickup, Wall, Hazard, Rigid, Breakable 순서입니다.
