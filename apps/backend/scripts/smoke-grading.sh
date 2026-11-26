#!/bin/sh
# Smoke test D3/D4: đăng ký/đăng nhập, chấm Writing, chấm Speaking (nếu truyền file WAV).
# Dùng: sh scripts/smoke-grading.sh [file.wav]   (BASE mặc định http://localhost:3000)
BASE="${BASE:-http://localhost:3000}"
U="smoke$(date +%s)"
P="Password123"

curl -s -X POST "$BASE/auth/register" -H 'Content-Type: application/json' \
  -d "{\"username\":\"$U\",\"password\":\"$P\",\"hoTen\":\"Smoke Test\"}" > /dev/null
TOKEN=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d "{\"username\":\"$U\",\"password\":\"$P\"}" |
  node -e "const j=JSON.parse(require('fs').readFileSync(0));const d=j.data||j;process.stdout.write(d.accessToken||d.access_token||'')")
[ -z "$TOKEN" ] && { echo "Login fail"; exit 1; }
echo "== Login OK ($U)"

ESSAY="Some people believe that technology has made our lives more complicated, while others think it has made life easier. In my opinion, technology has largely simplified daily tasks, although it brings certain challenges. Firstly, communication has become faster and cheaper. People can contact friends and family abroad instantly through messaging apps. Secondly, many routine jobs such as banking or shopping can now be done online, which saves a great deal of time. However, some people feel overwhelmed by constant notifications and the pressure to stay connected. In conclusion, I believe the benefits of technology outweigh its drawbacks."

echo "== Writing"
curl -s -X POST "$BASE/ai/grade/writing" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d "{\"taskType\":\"task2\",\"prompt\":\"Has technology made life easier or more complicated?\",\"essay\":\"$ESSAY\",\"explainLang\":\"vi\"}" |
  node -e "console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0)),null,2))"

if [ -n "$1" ]; then
  echo "== Speaking ($1)"
  curl -s -X POST "$BASE/ai/grade/speaking" -H "Authorization: Bearer $TOKEN" \
    -F "file=@$1;type=audio/wav" -F "questionText=Describe a place you like to visit." \
    -F "mode=casual" -F "explainLang=vi" |
    node -e "console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0)),null,2))"
fi
