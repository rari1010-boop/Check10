# 체험단 당첨 관리

체험단 응모/당첨 내역을 한 화면에서 보는 단일 HTML 페이지입니다.
빌드 과정 없이 `index.html` 하나로 동작하며, GitHub Pages(`main` 브랜치 루트)로 배포됩니다.

- 주소: https://rari1010-boop.github.io/Check10/

## 구조

```
index.html   # 화면 전체(스타일 + 스크립트 포함). 이 파일만 고치면 됩니다.
README.md    # 이 문서
```

## 동작 방식

- 데이터는 브라우저의 `localStorage`(키: `trial-campaigns-v1`)에 저장됩니다.
  즉, 저장된 내용은 **그 브라우저에만** 남습니다. 다른 기기·다른 브라우저에서는
  `index.html`에 들어 있는 기본 목록이 보입니다.
- 화면의 `백업 내보내기`로 JSON 파일을 받고, `백업 가져오기`로 복원할 수 있습니다.

## 수정 방법

1. `index.html`을 직접 편집합니다.
   - 기본 목록: 스크립트 안의 `var seed = [...]` 부분
   - 문구·디자인: 같은 파일의 마크업과 `<style>` 부분
2. 변경 사항을 이 저장소에 올리면 1~2분 뒤 배포 주소에 반영됩니다.

```
git add -A
git commit -m "내용 수정"
git push
```

## 참고

- 검색엔진에 노출되지 않도록 `index.html`의 `<head>`에
  `<meta name="robots" content="noindex,nofollow">`를 넣어 두었습니다.
  필요 없으면 그 한 줄을 지우면 됩니다.

