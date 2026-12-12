import json, urllib.request

URL='https://textdb.dev/api/data/check10-app-a6dde9050bc31890'
def get():
    return json.load(urllib.request.urlopen(URL))

D='2026-12-12'
new=[
 dict(id='insta-1212-haetsaldak', kind='댓글', name='햇살닭 연말감사제 숨은단어 이벤트',
      product="참여완료(팔로우+좋아요+'연말감사제' 댓글) · 마감 12/14 · 소스통살 5종 10명 · 당첨 시 SNS 후기 필수", result_date='12/15'),
 dict(id='insta-1212-laracost', kind='댓글', name='라라코스트 15주년 퀴즈 이벤트',
      product="참여완료(팔로우+좋아요+정답 '15주년' 댓글) · 마감 12/17 · 투썸 아메리카노 10명", result_date='12/18'),
 dict(id='insta-1212-seika', kind='댓글', name='세이카 코리아 두피샴푸 퀴즈 이벤트',
      product="참여완료(팔로우+좋아요+정답 '세이카 두피샴푸' 댓글) · 마감 12/23 · 세이카 제품 본품", result_date='12/24'),
 dict(id='insta-1212-bkcook', kind='댓글', name='BK쿡웨어 겨울 퓨전 레시피 이벤트',
      product='참여완료(팔로우+좋아요+레시피 댓글+친구 태그) · 마감 12/27 · 세라믹 그래닛팬 28cm 3명', result_date='12/28'),
 dict(id='insta-1212-jbj', kind='댓글', name='JBJ 메종드 세탁바구니 이벤트',
      product="참여완료(좋아요+'메종드 세탁바구니' 댓글+친구 태그) · 마감 12/18 · 메종드 세탁바구니 3명", result_date='12/18 DM'),
 dict(id='insta-1212-italian', kind='댓글', name='이태리푸드마켓 파스타 이벤트',
      product="참여완료(팔로우+좋아요+'2번 라구파' 댓글+친구 태그) · 마감 12/15 · 파스타면 3종 세트 3명", result_date='12/16'),
 dict(id='insta-1212-slowrabbit', kind='댓글', name='슬로우래빗 김치 조합 이벤트',
      product='참여완료(팔로우+좋아요+수육 쌈밥 댓글+친구 태그) · 마감 12/15 · 곤약쌀 10개 5명', result_date='12/16 DM'),
 dict(id='insta-1212-olpark', kind='댓글', name='올림픽공원스포츠센터 2027 운동 다짐 이벤트',
      product='참여완료(팔로우+좋아요+다짐 댓글) · 마감 12/25 · 치킨 교환권 40명', result_date='12/29'),
 dict(id='insta-1212-drrobbin', kind='댓글', name='닥터로빈 밀키트 연말 이벤트',
      product='참여완료(팔로우+좋아요+저장+저당 폭립 댓글+친구 태그) · 마감 12/27 · 저당 밀키트 세트', result_date='12/28'),
 dict(id='insta-1212-heyday', kind='댓글', name='헤이데이매거진 폼폼 후드 패딩 이벤트',
      product='참여완료(팔로우+좋아요+원하는 제품 댓글+친구 태그) · 마감 2027-01-11 · 퍼 트리밍 폼폼 후드 패딩', result_date='미확인'),
 dict(id='insta-1212-coway', kind='댓글', name='코웨이 사회공헌 1만 팔로워 감사 이벤트',
      product='참여완료(팔로우+좋아요+축하 댓글) · 마감 12/17 · 투썸 1만원권 10명', result_date='12/21'),
 dict(id='insta-1212-snb', kind='댓글', name='S&B Foods 줌인 퀴즈 이벤트',
      product="참여완료(좋아요+정답 '골드카레' 댓글+친구 태그) · 마감 12/27 · 골드카레 매운맛+파우치 10명", result_date='12/30 DM'),
 dict(id='insta-1212-haagen', kind='댓글', name='하겐다즈 2027 소원 이벤트',
      product='참여완료(팔로우+좋아요+소원 댓글+친구 태그) · 마감 12/17 · 다크 체리 쇼콜라 케이크 5명', result_date='12/23'),
 dict(id='insta-1212-quone', kind='친구태그 보완', name='큐원 알룰로스 새해 소원 이벤트(친구 태그 보완)',
      product='기존 응모(12/11) 댓글의 오타 태그 @dkfrhtlvek21 → @dkfrjtlvek21 보완 댓글 추가·좋아요 · 12/27 마감', result_date='미확인'),
 dict(id='insta-1212-trademarket', kind='폼+인증샷', name='♥ 전통시장육성재단 정답 이벤트',
      product="정답 '상상노리터' 댓글 필요, @전통시장육성재단·@iksan_hub 팔로우 캡처+댓글 인증샷을 폼(naver.me/Gy0SAOMD)에 제출 → 걍이님 확인 필요 · 마감 12/25 · 투썸 케이크+아메리카노 60명", result_date='2027-01-08'),
 dict(id='insta-1212-gongju', kind='폼+인증샷', name='♥ 공주시청 연말 이벤트',
      product='팔로우 인증 캡처+구글폼 제출 필요 → 걍이님 확인 필요 · 마감 12/20 · 투썸 화이트 스초생 200명', result_date='12/22'),
]

doc=get()
items=doc['data']['items']
have={it.get('id') for it in items}
added=[]
for n in new:
    if n['id'] in have: continue
    it=dict(n); it['applied_at']=D; it['checked']=False; it['site']='인스타 이벤트'
    items.append(it); added.append(it['id'])
body=json.dumps(doc, ensure_ascii=False).encode()
req=urllib.request.Request(URL, data=body, headers={'Content-Type':'text/plain'}, method='POST')
r=urllib.request.urlopen(req)
print('status', r.status, 'added', len(added))
print(added)

chk=get()
ids={it.get('id') for it in chk['data']['items']}
print('total', len(chk['data']['items']), 'missing', [a for a in added if a not in ids])
