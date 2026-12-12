import json, urllib.request

URL='https://textdb.dev/api/data/check10-app-a6dde9050bc31890'
def get():
    return json.load(urllib.request.urlopen(URL))

D='2026-12-13'
new=[
 dict(id='insta-1213-kmi', kind='댓글', name='KMI 한국의학연구소 나에게 줄 상 이벤트',
      product='참여완료(팔로우+좋아요+댓글) · ~12/15 · 파리바게뜨 1만원권 10명 · 발표 12/18', result_date='12/18'),
 dict(id='insta-1213-kumon', kind='댓글', name='구몬 성인 나에게 주고 싶은 상 이벤트',
      product='참여완료(팔로우+좋아요+댓글) · 12/9~12/15 · LED 무드등 5명·더벤티 말차라떼 10명 · 발표 12/18', result_date='12/18'),
 dict(id='insta-1213-jungfrau', kind='댓글', name='동신항운 융프라우 2027 달력 이벤트',
      product='참여완료(팔로우+좋아요+🚂 댓글) · 12/8~12/15 · 2027 융프라우 달력 30명 · 발표 12/17', result_date='12/17'),
 dict(id='insta-1213-jejuair', kind='댓글', name='제주항공 올해 기억에 남는 콘텐츠 이벤트',
      product='참여완료(팔로우+좋아요+댓글) · 12/9~12/15 · 커피 쿠폰 10명 · 발표 12/21', result_date='12/21'),
 dict(id='insta-1213-kolon', kind='댓글', name='코오롱몰 연말룩 코디 이벤트',
      product='참여완료(팔로우+좋아요+코디 댓글) · 12/9~12/15 · 넘버투애니원 제품 중 1종 4명 · 발표 12/16', result_date='12/16'),
 dict(id='insta-1213-bonggong', kind='댓글', name='경기도 봉공이 행복했던 일 이벤트',
      product='참여완료(팔로우+좋아요+댓글) · 12/9~12/16 · 아웃백 3만원권 10명 · 발표 12/18', result_date='12/18'),
 dict(id='insta-1213-nucare', kind='댓글', name='뉴케어 캠페인 3관왕 축하 이벤트',
      product='참여완료(팔로우+좋아요+축하 댓글) · 12/9~12/16 · 고칼슘 영양갱 50명 · 발표 12/23', result_date='12/23'),
 dict(id='insta-1213-dongseongro', kind='댓글', name='동성로 크리스마스 공연 기대평 이벤트',
      product='참여완료(팔로우+좋아요+기대평 댓글+친구 태그) · 12/9~12/16 · 투썸 1만원권 35명·네이버페이 5천원 60명 · 발표 12/23', result_date='12/23'),
 dict(id='insta-1213-getty', kind='댓글', name='게티이미지코리아 보고 싶은 콘텐츠 이벤트',
      product='참여완료(팔로우+좋아요+댓글+친구 태그) · 12/4~12/18 · 케이크 쿠폰 1명·BBQ 2명·스타벅스 12명 · 발표 12/23', result_date='12/23'),
 dict(id='insta-1213-petersea', kind='댓글', name='피터씨마켓 가시 없는 고등어 이벤트',
      product='참여완료(팔로우+좋아요+댓글+친구 태그) · 12/7~12/17 · 고등어 모자+가시제로고등어 10명 · 발표 12/18', result_date='12/18'),
 dict(id='insta-1213-harbor', kind='폼+리그램', name='♥ 대한민국 국가어항 욕지항 삼행시 이벤트',
      product='친구 태그 댓글+리그램+네이버폼(이름·연락처) 필요 → 걍이님 확인 필요 · ~12/15 · 네이버페이 10만원 5명', result_date='미확인'),
 dict(id='insta-1213-deullak', kind='폼+인증샷', name='♥ 들락날락 충북 인생 여행지 이벤트',
      product='팔로우+좋아요+댓글 후 댓글 캡처를 폼에 제출 → 걍이님 확인 필요 · ~12/15 · 네이버페이 1만원 50명 · 발표 12/16', result_date='12/16'),
 dict(id='insta-1213-milwaukee', kind='폼+댓글', name='♥ 밀워키코리아 새해 덕담 이벤트',
      product='팔로우+덕담 댓글+참여폼 신청 → 걍이님 확인 필요 · 12/9~12/15 · 밀워키 달력 200명 · 발표 12/21', result_date='12/21'),
 dict(id='insta-1213-gangjin', kind='폼+댓글', name='♥ 강진군 반반 이행시 이벤트',
      product='반반 이행시 댓글+네이버폼(이름·연락처)+구독 인증 → 걍이님 확인 필요 · 12/7~12/18 · 네이버페이 1만원 200명', result_date='미확인'),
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

chk=get()
ids={it.get('id') for it in chk['data']['items']}
print('total', len(chk['data']['items']), 'missing', [a for a in added if a not in ids])
