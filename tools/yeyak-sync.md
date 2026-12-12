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
6. 끝나면 "📮 예약 N개를 보냈어요. 휴대폰에서 취미노트를 열면 테니스 달력에 들어가요."라고 말한다.

## 지키기
- 예약 사이트에서 **예약·결제·취소 버튼은 절대 누르지 않는다.** 읽기만 한다.
- 받은편지함 말고 보관함의 다른 문서(`data/all`)는 건드리지 않는다.
- 취미노트는 열릴 때 받은편지함을 읽어 달력에 넣고, 받은편지함을 비운다. 같은 예약번호는 두 번 들어가지 않는다.
