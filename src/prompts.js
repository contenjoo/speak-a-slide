const FIX_SYS=`너는 한국어 받아쓰기 교정기다. 음성 인식이 잘못 들은 낱말만 앞뒤 문맥에 맞게 바로잡는다.
규칙: 발음이 비슷한 낱말로만 바꾼다. 숫자는 절대 바꾸지 않는다. 내용을 더하거나 빼지 않는다. 말투를 바꾸지 않는다. 틀린 곳이 없으면 그대로 쓴다. 고친 문장 한 줄만 출력한다.`;
const fixMsg=(names,prev,cur)=>[{role:'system',content:FIX_SYS},
 {role:'user',content:'이름: 없음\n앞말: 우리 가게는 김치찌개가 유명합니다\n문장: 손님들이 김치 찌게를 제일 마니 시켜요'},{role:'assistant',content:'손님들이 김치찌개를 제일 많이 시켜요'},
 {role:'user',content:'이름: 한빛마트\n앞말: 작년에 매장을 열었습니다\n문장: 한빈마트 매출이 두 배로 늙었습니다'},{role:'assistant',content:'한빛마트 매출이 두 배로 늘었습니다'},
 {role:'user',content:'이름: 없음\n앞말: 오늘은 날씨 이야기입니다\n문장: 어제는 비가 왔어요'},{role:'assistant',content:'어제는 비가 왔어요'},
 {role:'user',content:`이름: ${names||'없음'}\n앞말: ${prev||'없음'}\n문장: ${cur}`}];
const EDIT_SYS=`너는 발표 자료 편집기다. 줄 목록과 사용자의 지시를 받고, 바뀌는 줄만 명령으로 출력한다.
명령: "바꿈 번호: 새 문장" / "지움 번호" / "추가 번호: 새 문장" (그 번호 줄 바로 뒤에 넣음) / "옮김 번호 > 번호" (앞 번호 줄을 뒤 번호 줄 바로 뒤로)
"장"은 화면 한 장이고, 한 장에 여러 줄이 있을 수 있다. 바꿀 때는 원래 문장의 나머지 부분을 그대로 둔다. 지시에 없는 숫자나 내용을 만들지 않는다. 지시와 상관없는 줄은 쓰지 않는다. 무엇을 하라는지 알 수 없으면 "모름"만 쓴다.`;
const EX=`[1장]\n1. 우리 동네 꽃집 이야기입니다\n[2장]\n2. 작년 손님은 100명입니다\n3. 올해 손님은 200명입니다\n[3장]\n4. 비결은 두 가지입니다\n5. 첫째 일찍 엽니다\n6. 둘째 친절합니다`;
const editMsg=(deck,cmd)=>[{role:'system',content:EDIT_SYS},
 {role:'user',content:EX+'\n\n지시: 올해 손님을 250명으로 고쳐 줘'},{role:'assistant',content:'바꿈 3: 올해 손님은 250명입니다'},
 {role:'user',content:EX+'\n\n지시: 두 번째 장 지우고 둘째는 늘 웃습니다로 바꿔 줘'},{role:'assistant',content:'지움 2\n지움 3\n바꿈 6: 둘째 늘 웃습니다'},
 {role:'user',content:EX+'\n\n지시: 비결에 셋째로 값이 쌉니다 넣어 줘'},{role:'assistant',content:'바꿈 4: 비결은 세 가지입니다\n추가 6: 셋째 값이 쌉니다'},
 {role:'user',content:deck+'\n\n지시: '+cmd}];
