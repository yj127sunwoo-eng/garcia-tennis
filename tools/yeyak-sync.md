# 테니스장 예약(서울시·영등포) → 가르시아 취미노트 자동 넣기

이 글은 가르시아 컴퓨터의 Claude(Claude 앱의 Code, "크로드 리모트" 폴더)에게 주는 일 안내다.
가르시아는 60대, 안내는 짧게 한 단계씩, 한국어로. 사용자를 "가르시아"라고 부른다.

## 확인할 예약 사이트 (둘 다 본다)
- **서울시 공공서비스예약**: https://yeyak.seoul.go.kr → 마이페이지 → 예약 내역
- **영등포구시설관리공단 체육시설 예약**: https://srent.y-sisul.or.kr → 마이페이지(나의 예약/신청 내역)
  - 대림운동장·양평누리 테니스장이 여기 있다.
  - 메뉴 이름이 다르면 "예약 내역", "신청 내역", "나의 예약" 같은 메뉴를 찾는다. 못 찾으면 가르시아에게 화면을 보여 달라고 한다.

가르시아가 "서울시만" 또는 "영등포만"이라고 하면 그 사이트만 본다. 아무 말 없으면 둘 다 본다.

## 할 일
1. **ego(lite) 브라우저**로 위 예약 사이트를 차례로 연다.
   - 로그인이 안 되어 있으면 멈추고 "가르시아, 에고 라이트에서 로그인해 주세요"라고 말한 뒤 기다린다.
   - **비밀번호를 대신 넣거나 저장하지 않는다.**
2. 각 사이트의 **예약 내역**(신청 내역)으로 간다. 오늘 이후 이용일의 예약을 모두 읽는다(여러 쪽이면 다음 쪽까지).
3. 예약마다 아래 모양으로 정리한다.
   - `n`: 예약번호 (예: 서울시 R26121000230509666). **영등포 사이트는 번호 앞에 `YDP`를 붙인다**(예: YDP2026121512345). 예약번호가 안 보이면 `YDP` + 날짜 + 시작시각 + 코트번호로 만든다(예: YDP202612201000-3).
   - `date`: 이용일 `YYYY-MM-DD`, `t1`/`t2`: 시작·끝 `HH:MM`
   - `place`: 짧은 코트 이름 + 코트 번호. 예: 남부 도로사업소 테니스장 A코트 → `남부도로A`, 이촌 한강공원 4번 코트 → `이촌한강4`, 보라매 1번코트 → `보라매1`, 대림운동장 테니스장 3번 → `대림3`, 양평누리 테니스장 2번 → `양평누리2`
   - `memo`: 비워 둔다(`""`). 예약번호·금액은 넣지 않는다.
   - 상태가 **취소**(취소완료·환불 포함)면 `"cancel": true` 를 붙인다. **대기자접수**는 넣지 않는다.
   - 결제대기·결제완료·예약완료는 모두 넣는다.
4. 정리한 목록을 가르시아에게 한 줄씩 보여 준다.
5. 취미노트 보관함의 **받은편지함**에 적는다.
   - 열쇠는 이 폴더의 `cloud-key.txt` 한 줄(24~64자 영문·숫자). 없으면 가르시아에게
     "취미노트 → 테니스 → 기록 → ☁️ 기록 보관함 → 🔑 다른 기기에서 보기 링크"의 링크를 달라고 해서
     `#k=` 뒤의 글자만 `cloud-key.txt`에 저장한다. 열쇠는 다른 곳에 쓰거나 보내지 않는다.
   - 주소: `https://firestore.googleapis.com/v1/projects/samhwan-tennis/databases/(default)/documents/garcia/{열쇠}/data/inbox?key=AIzaSyD7PvURX0UsnvUD6sLomP568HShphiFSFE`
   - 먼저 GET 해서 `fields.json.stringValue`(JSON 배열)가 있으면 읽고, 같은 `n`은 새 것으로 바꿔 합친다.
   - PATCH, 본문: `{"fields":{"json":{"stringValue":"<위 배열을 JSON 문자열로>"}}}`
   - 윈도우 PowerShell 예:
     ```powershell
     $key = (Get-Content cloud-key.txt).Trim()
     $url = "https://firestore.googleapis.com/v1/projects/samhwan-tennis/databases/(default)/documents/garcia/$key/data/inbox?key=AIzaSyD7PvURX0UsnvUD6sLomP568HShphiFSFE"
     $list = @( @{n="R26121000230509666"; date="2026-12-19"; t1="07:00"; t2="09:00"; place="남부도로A"; memo=""} )
     $body = @{ fields = @{ json = @{ stringValue = ($list | ConvertTo-Json -Compress -AsArray) } } } | ConvertTo-Json -Depth 5
     Invoke-RestMethod -Method Patch -Uri $url -ContentType "application/json; charset=utf-8" -Body ([Text.Encoding]::UTF8.GetBytes($body))
     ```
     (`-AsArray`가 없는 옛 PowerShell이면 배열을 직접 `[...]` 문자열로 만든다.)
5-1. **취소돼서 목록에서 사라진 예약도 빠지게**, 사이트마다 지금 보이는 예약번호 전체를 한 줄 더 덧붙인다.
   - 서울시: `{"type":"sync","site":"seoul","ns":["R2612...","R2612..."]}` / 영등포: `{"type":"sync","site":"ydp","ns":["YDP...","YDP..."]}`
   - `ns`에는 그 사이트에서 **오늘 이후 이용일의 살아 있는 예약**(결제대기·결제완료·예약완료) 번호를 **빠짐없이** 넣는다. 취소·대기자접수는 넣지 않는다.
   - 앱은 이 목록에 없는 그 사이트의 앞으로 예약을 달력에서 뺀다. 그러니 **예약 내역을 끝까지 다 읽지 못했으면(로그인 풀림, 막힘, 다음 쪽 실패) sync 줄은 보내지 않는다.**
   - 위 5번처럼 inbox를 먼저 읽고, 예전 `type:'sync'` 줄 중 같은 site는 빼고 덧붙인다.
6. 끝나면 "📮 예약 N개를 보냈어요. 휴대폰에서 취미노트를 열면 테니스 달력에 들어가요."라고 말한다.

## 지키기
- 사이트에 **"비정상 접근"**, "자동 접근 차단", 보안 문자 같은 막힘이 뜨면 **바로 멈추고** 가르시아에게 알린다.
  - 다른 브라우저(Claude 브라우저 등)로 바꾸거나 방법을 바꿔서 다시 시도하지 않는다.
  - 서울시는 로그인한 상태에서 한 번 시도해 보고, 그래도 막히면 **서울시 빈 코트 찾기는 그만한다**(내 예약 내역 넣기는 막히지 않을 때만 계속).
- 확인은 하루 몇 번만 한다. 짧은 간격으로 계속 새로고침하지 않는다.
- 예약 사이트에서 **예약·결제·취소 버튼은 절대 누르지 않는다.** 읽기만 한다.
- 받은편지함 말고 보관함의 다른 문서(`data/all`)는 건드리지 않는다.
- 취미노트는 열릴 때 받은편지함을 읽어 달력에 넣고, 받은편지함을 비운다. 같은 예약번호는 두 번 들어가지 않는다.

## 🟢 빈 코트 찾기 (주말 + 평일 저녁) (가르시아가 "빈 코트 찾아 줘"라고 하거나 정해진 시간에)
1. **기준 위치에서 반경 15km 안**의 테니스장만 본다.
   - 기준 위치는 이 폴더의 `base-location.txt`(동네 이름이나 주소 한 줄). 없으면 가르시아에게 "어디를 기준으로 15km를 잴까요? (예: 집 동네)"라고 한 번 묻고 저장한다. 이 파일은 다른 곳에 보내지 않는다.
   - 거리는 기준 위치와 테니스장 사이의 직선거리로 잰다. 처음 한 번 15km 안 테니스장 목록을 만들어 `courts-15km.txt`에 저장하고 가르시아에게 보여 준다. 다음부터는 그 목록을 쓴다.
   - 위 두 예약 사이트(서울시·영등포)에 있는 테니스장만 대상이다.
2. 그 테니스장들의 **앞으로 2주 안** 예약 현황(달력)에서 아래 시간만 본다.
   - **토요일·일요일**: 하루 전체
   - **평일(월~금) 저녁**: 시작 시각이 **18:00이거나 그보다 늦은** 칸 (18:00 시작 포함)
   - **지금 바로 예약할 수 있는 빈칸("예약 가능", "신청 가능")만** 고른다.
   - **"대기", "대기자 접수", "대기 신청"으로 나오는 칸은 빈 코트가 아니다. 넣지 않는다.** 특히 **보라매**는 대부분 대기 접수로 나오므로, 대기가 아니라 바로 예약 가능한 칸만 넣는다.
   - 마감·예약완료·접수 전(아직 안 열림) 칸도 넣지 않는다.
3. **예약·대기 신청 버튼은 절대 누르지 않는다.** 보기만 한다. 페이지는 천천히, 하루 몇 번만 확인한다.
4. 찾은 빈칸을 아래 모양으로 정리한다(없으면 빈 배열 `[]`).
   - `{"date":"2026-12-20","t1":"08:00","t2":"10:00","place":"남부도로B","url":"그 코트 예약 페이지 주소(https)"}`
   - `place`는 위 예약 넣기와 같은 짧은 이름 + 코트 번호.
5. `data/free` 칸에 쓰다가 403(권한 없음)이 나오면, 아래 "예약 오픈 시간표" 3번과 똑같이 **`data/inbox`에 덧붙여** 보낸다. 이때 한 줄은 `{"type":"free","at":<밀리초>,"list":[찾은 빈칸 배열]}`이고, 덧붙이기 전에 예전 `type:'free'` 줄은 뺀다.
   - `data/free`가 써지면 그대로 써도 된다: `{"fields":{"json":{"stringValue":"<배열 JSON 문자열>"},"at":{"integerValue":"<지금 시각 밀리초>"}}}`
   - PowerShell: `$at = [DateTimeOffset]::Now.ToUnixTimeMilliseconds()`
6. 취미노트는 열릴 때 이 칸을 읽어 홈과 테니스 화면 맨 위에 "🟢 빈 코트"로 보여 주고, 새로 생긴 빈칸이 있으면 알림 글을 띄운다.
7. 빈칸이 새로 생겼으면 가르시아에게도 "🟢 12/20(일) 08:00 남부도로B 비었어요"처럼 말해 준다.

## ⏰ 예약 오픈 시간표 정리 (가르시아가 "오픈 시간표 정리해 줘"라고 할 때)
0. **보라매·동작은 넣지 않는다**(가르시아 요청, 2026-12-12). 대림운동장·양평누리는 **매월 20일**이다.
1. 가르시아가 자주 가는 테니스장마다 **예약이 열리는 날짜와 시각**을 예약 사이트의 공지·이용안내에서 **읽기만** 해서 확인한다. 모르면 추측하지 말고 가르시아에게 묻는다.
2. 아래 모양의 목록을 만들어 가르시아에게 먼저 보여 주고, "맞다"고 하면 올린다.
   - `n`: 이름(짧게, 예 `보라매`, `남부도로`, `대림운동장`)
   - `site`: 예약 사이트 주소(https)
   - `rule`: 사람이 읽는 설명(예 `매월 10일·25일 0시`)
   - `kind`: `daily`(매일) · `month`(매월 며칠) · `week`(매주 무슨 요일) · `biweek`(2주마다)
   - `days`: month일 때 날짜들 `[10,25]` / `dow`: week일 때 요일 `[1]`(0=일,1=월…6=토) / `anchor`: biweek일 때 기준 날짜 `"2026-12-05"`
   - `h`: 시(0~23), `m`: 분(없으면 0)
   - `warn`: 확실하지 않으면 짧은 메모(예 `기준일 확인 중`)
3. **목록 전체를 보낸다.** 빠진 곳은 앱에서 사라지니 전부 넣는다.
   - `data/opens` 칸은 쓰기가 막혀 있다(403). **예약 넣기에 쓰는 `data/inbox` 칸**에 `{"type":"opens","at":<밀리초>,"list":[...]}` 한 줄을 **덧붙여** 보낸다.
   - inbox에 아직 앱이 안 가져간 예약이 있을 수 있으니, **먼저 읽고 그 배열 끝에 덧붙인 뒤** 다시 쓴다.
```powershell
$key = Get-Content cloud-key.txt
$url = "https://firestore.googleapis.com/v1/projects/samhwan-tennis/databases/(default)/documents/garcia/$key/data/inbox?key=AIzaSyD7PvURX0UsnvUD6sLomP568HShphiFSFE"
$old = @(); try { $d = Invoke-RestMethod -Uri $url; if ($d.fields.json.stringValue) { $old = @($d.fields.json.stringValue | ConvertFrom-Json) } } catch {}
$list = @(
  @{n='한강공원'; site='https://yeyak.seoul.go.kr/web/main.do'; rule='매월 1일 0시'; kind='month'; days=@(1); h=0},
  @{n='남부도로'; site='https://yeyak.seoul.go.kr/web/main.do'; rule='매월 10일·25일 0시'; kind='month'; days=@(10,25); h=0}
)
$at = [DateTimeOffset]::Now.ToUnixTimeMilliseconds()
$all = @($old | Where-Object { $_.type -ne 'opens' }) + @(@{type='opens'; at=$at; list=$list})
$json = ConvertTo-Json -InputObject $all -Compress -Depth 6
$body = @{ fields = @{ json = @{ stringValue = $json } } } | ConvertTo-Json -Depth 6
Invoke-RestMethod -Method Patch -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -Uri $url
```
4. 휴대폰에서 취미노트를 열면 **테니스 → ⏰ 예약 오픈** 화면과 달력, 홈의 할 일에 바로 반영되고, 달력의 ⏰ 알림 버튼으로 휴대폰 알림을 넣을 수 있다.
5. 앞으로 오픈 규칙이 바뀐 걸 알게 되면 같은 방법으로 다시 올린다. `data/all`은 절대 건드리지 않는다.
