'use strict';
// 방과후 커리큘럼. 과목(길)마다 1차 전체 과정 → 2차 응용·심화 → 3차 확장·연동 → 4차부터 실전 프로젝트로 이어진다. 한 줄은 ‘교육내용|개념|실습’이다.
const Curri = (() => {
  const L = s => s.trim().split('\n').map(x => { const [t, c, p] = x.trim().split('|'); return { t, c, p }; });
  const U = {
    jsp: L(`개발 환경과 웹의 동작 원리|요청·응답 구조, 톰캣과 프로젝트 구조|톰캣 설치, 첫 JSP 페이지 실행
      HTML 폼과 요청 처리|GET·POST 차이, 폼 태그와 request 객체|회원가입 폼을 만들어 입력값 출력하기
      JSP 기본 문법|스크립트 요소, 지시자, 액션 태그|머리글·바닥글을 include로 나누기
      서블릿 기초|서블릿 생명주기, doGet·doPost, URL 매핑|폼 데이터를 받아 처리하는 서블릿 작성
      내장 객체와 페이지 이동|page·request·session·application 범위, forward와 redirect|화면 사이에 값 전달하기
      쿠키와 세션|상태 유지 원리, 세션 유지 시간|로그인·로그아웃과 접근 제한 구현
      EL과 JSTL|표현 언어, 조건·반복 태그|스크립틀릿을 걷어내고 목록 화면 다시 만들기
      DB 설계와 JDBC 연결|테이블 설계, Connection·PreparedStatement|회원 테이블 생성, 연결 확인
      DAO·DTO로 목록·상세 조회|계층을 나누는 이유, ResultSet 처리|게시글 목록과 상세 화면 구현
      등록·수정·삭제(CRUD)|SQL과 화면의 연결, 입력값 검증|게시판 글쓰기·수정·삭제 완성
      MVC 패턴 적용|모델·뷰·컨트롤러 역할, 프런트 컨트롤러|게시판을 MVC 구조로 정리하기
      페이지 나누기와 검색|페이징 계산, 조건 검색 SQL|게시판에 페이징과 검색 추가
      필터와 파일 업로드|필터 동작, 멀티파트 요청|한글 인코딩·로그인 필터, 첨부파일 처리`),
    spring: L(`Spring Boot 시작하기|JSP·서블릿 방식과의 차이, 프로젝트 구조와 의존성|프로젝트 생성, 첫 컨트롤러 실행
      컨트롤러와 화면 템플릿|요청 매핑, Model, 템플릿 문법|목록·상세 화면 만들기
      의존성 주입과 계층 구조|IoC·DI, Controller·Service·Repository 역할|기능을 세 계층으로 나누기
      DB 연결과 MyBatis|데이터소스 설정, 매퍼 인터페이스와 XML|게시글 조회 SQL 연결
      게시판 CRUD 구현|요청 흐름과 PRG 패턴|등록·수정·삭제 기능 완성
      입력값 검증과 예외 처리|Validation 애너테이션, 공통 예외 처리|오류 메시지와 오류 화면 만들기
      페이징·검색·정렬|동적 SQL, 페이지 객체|검색 조건이 유지되는 목록 구현
      로그인과 세션 관리|인증 흐름, 비밀번호 암호화, 인터셉터|회원가입·로그인, 글쓴이만 수정하기
      파일 업로드와 댓글|MultipartFile, 1:N 관계|이미지 첨부와 댓글 기능 추가
      REST API 맛보기|JSON 응답, @RestController, HTTP 상태 코드|댓글을 비동기 요청으로 바꾸기
      테스트와 설정 분리|단위 테스트, 개발·운영 설정 나누기|서비스 테스트 작성, 실행 파일 만들기`),
    spring2: L(`구조 다시 보기와 리팩터링|계층별 책임, DTO와 엔티티 분리|기존 게시판 코드 개선하기
      JPA와 엔티티 설계|ORM 개념, 엔티티 매핑, 영속성|회원·게시글 엔티티 작성
      연관관계와 조회 최적화|1:N·N:1 매핑, 지연 로딩, N+1 문제|댓글·첨부파일 연관 조회
      REST API 설계|자원 중심 URL, 상태 코드, 응답 규격|게시판 API 전체 구현
      API 예외 처리와 문서화|공통 응답, OpenAPI 문서|API 문서 화면 만들기
      Spring Security 기초|인증과 인가, 필터 체인|로그인과 역할별 접근 제어
      토큰 인증(JWT)|세션과 토큰 비교, 발급과 검증|토큰으로 로그인 상태 유지하기
      트랜잭션과 동시성|트랜잭션 범위, 잠금|좋아요·재고 기능을 안전하게 처리
      캐시와 성능 점검|캐시 적용 위치, 느린 쿼리 찾기|목록 조회 속도 개선
      테스트 코드|단위·통합 테스트, 모의 객체|핵심 서비스와 API 테스트 작성`),
    link: L(`화면과 서버의 분리|SPA와 REST API 구조, CORS|프런트·백엔드 프로젝트 나누어 만들기
      Vue 핵심 문법|반응형 데이터, 지시자, 이벤트|목록과 입력 화면 구현
      컴포넌트 설계|props·emit, 화면 쪼개기|게시글 카드와 폼을 컴포넌트로 만들기
      라우터와 화면 이동|경로 매개변수, 내비게이션 가드|목록·상세·작성 화면 연결
      API 연동|axios, 비동기 처리, 로딩과 오류 표시|Spring Boot API로 CRUD 연결
      상태 관리와 로그인 연동|Pinia, 토큰·세션 보관|로그인 상태에 따라 화면 바꾸기
      파일·이미지 연동|업로드 요청, 미리보기|이미지 첨부 게시판 완성
      외부 API 활용|공공데이터·지도 API, 인증키 관리|지도 또는 날씨 정보 화면에 넣기
      실시간 기능|폴링과 WebSocket 비교|알림 또는 채팅 기능 추가
      배포|빌드, 서버 환경, 환경 변수|완성한 서비스를 서버에 올리기`),
    java: L(`개발 환경과 자바의 구조|JDK·JVM, 컴파일과 실행|IDE 설정, 첫 프로그램 작성
      변수·자료형·연산자|기본형과 참조형, 형변환|성적 계산기 만들기
      조건문과 반복문|if·switch, for·while|구구단, 숫자 맞히기 게임
      배열과 문자열|1·2차원 배열, String 메서드|점수표 정렬과 집계
      메서드|매개변수·반환값, 오버로딩|반복되는 코드를 메서드로 나누기
      클래스와 객체|필드·메서드·생성자, this|학생 클래스 설계
      캡슐화와 static|접근 제한자, getter·setter|은행 계좌 프로그램
      상속과 다형성|extends, 오버라이딩, 업캐스팅|도형 넓이 계산 프로그램
      추상 클래스와 인터페이스|구현 강제, 느슨한 연결|결제 방식 바꿔 끼우기
      예외 처리|try-catch-finally, 사용자 정의 예외|잘못된 입력에도 멈추지 않게 만들기
      컬렉션 기초|List·Set·Map|콘솔 주소록 CRUD`),
    java2: L(`객체지향 설계 다지기|단일 책임, 인터페이스 중심 설계|기존 프로그램 구조 개선
      제네릭과 컬렉션 심화|타입 매개변수, Comparator|정렬·검색 기능 만들기
      람다와 스트림|함수형 인터페이스, 중간·최종 연산|집계 코드를 스트림으로 바꾸기
      파일 입출력|바이트·문자 스트림, 직렬화|데이터를 파일에 저장·복원
      날짜·문자열 처리와 정규식|java.time, 패턴 검사|입력값 검증 도구 만들기
      스레드와 동기화|Thread·Runnable, 공유 자원|동시 예매 프로그램
      네트워크 기초|소켓, 서버·클라이언트|콘솔 채팅 프로그램
      JDBC와 DB 연동|PreparedStatement, 트랜잭션|주소록을 DB로 옮기기
      디자인 패턴|싱글턴·전략·팩토리|결제·할인 정책에 패턴 적용
      단위 테스트|JUnit, 경계값|핵심 기능 테스트 작성`),
    front: L(`웹의 구조와 HTML 기초|태그·속성, 시맨틱 구조|자기소개 페이지 작성
      폼과 표|입력 요소, 접근성 label|신청서 화면 만들기
      CSS 선택자와 박스 모델|우선순위, 여백·테두리|카드 디자인 적용
      레이아웃(Flex·Grid)|정렬 축, 격자 배치|메인 화면 레이아웃 구현
      반응형 웹|미디어 쿼리, 상대 단위|휴대폰·PC 화면 대응
      JavaScript 기본 문법|변수·조건·반복·함수|계산기 만들기
      배열과 객체|map·filter, 객체 구조|상품 목록 데이터 다루기
      DOM과 이벤트|요소 선택·변경, 이벤트 처리|할 일 목록 앱
      입력값 검증과 저장|정규식, localStorage|새로 고쳐도 남는 메모장
      비동기 통신|fetch, JSON, async·await|공개 API 데이터 보여 주기`),
    front2: L(`모던 JavaScript|구조 분해, 모듈, 클로저|기존 코드를 모듈로 나누기
      컴포넌트식 화면 설계|상태와 화면의 분리|탭·모달·슬라이드 구현
      CSS 애니메이션과 상호작용|transition, transform|움직이는 메뉴와 카드
      비동기 심화|Promise, 오류 처리, 병렬 요청|검색 자동 완성 만들기
      개발 도구|npm, Vite, 브라우저 디버깅|개발 환경 구성과 빌드
      차트와 시각화|데이터 가공, 차트 라이브러리|대시보드 화면 제작
      웹 접근성과 성능|대체 텍스트, 이미지 최적화|점검 도구로 페이지 개선
      Git 협업|브랜치, 병합, 충돌 해결|팀 저장소에서 화면 나누어 만들기`),
    vue: L(`Vue 시작하기|SPA 개념, Vite 프로젝트 구조|첫 컴포넌트 실행
      반응형 데이터와 템플릿|ref·reactive, 보간과 v-bind|프로필 화면 만들기
      조건·반복 렌더링|v-if·v-for, key|상품 목록 출력
      이벤트와 폼 입력|v-on, v-model|할 일 등록·삭제
      계산 속성과 감시자|computed·watch|검색·필터 기능
      컴포넌트 통신|props, emit, slot|목록·항목 컴포넌트 분리
      생명주기와 API 호출|onMounted, axios|서버 데이터 목록 표시
      라우터|경로 설정, 동적 경로|목록·상세 화면 이동
      상태 관리|Pinia 저장소|장바구니 구현
      스타일과 UI 라이브러리|scoped CSS, UI 프레임워크|화면 디자인 완성`),
    vue2: L(`컴포저블과 코드 재사용|로직 분리, 재사용 단위|공통 API 호출 함수 만들기
      라우터 심화|내비게이션 가드, 지연 로딩|로그인해야 볼 수 있는 화면
      폼 검증|검증 규칙, 오류 표시|회원가입 폼 완성
      상태 관리 심화|저장소 분리, 새로 고침 대응|로그인 상태 유지
      성능 개선|불필요한 렌더링, 가상 목록|긴 목록 최적화
      차트·지도 컴포넌트|외부 라이브러리 감싸기|대시보드 구현
      컴포넌트 테스트|테스트 도구, 사용자 관점 검증|핵심 화면 테스트
      빌드와 배포|환경 변수, 정적 호스팅|완성 화면 공개하기`),
    py: L(`파이썬 시작하기|실행 방식, 변수와 자료형|개발 환경 설정, 간단한 계산기
      문자열과 입출력|인덱싱·슬라이싱, f-문자열|영수증 출력 프로그램
      조건문과 반복문|if·for·while|업다운 게임
      리스트와 튜플|목록 다루기, 컴프리헨션|성적 처리 프로그램
      딕셔너리와 집합|키와 값, 중복 제거|단어 빈도 세기
      함수|매개변수·반환값, 지역 변수|기능을 함수로 나누기
      모듈과 패키지|표준 라이브러리, pip|날짜·난수 활용 프로그램
      파일과 예외 처리|파일 읽기·쓰기, try-except|CSV 성적표 저장
      클래스 기초|객체, 생성자, 메서드|도서 관리 프로그램
      데이터 다루기 맛보기|pandas 표, 간단한 그래프|공개 데이터 살펴보기`),
    py2: L(`데이터 분석 환경|노트북, NumPy 배열|배열 연산 실습
      pandas로 데이터 불러오기|데이터프레임, 열 선택과 필터|공공데이터 불러와 살펴보기
      데이터 정리|결측값·이상값, 형 변환|지저분한 데이터 정리하기
      집계와 결합|groupby, merge|여러 표를 합쳐 통계 내기
      시각화|그래프 고르는 법, matplotlib|주제별 그래프 작성
      웹 데이터 수집|요청과 HTML 구조, 이용 규칙|공개 페이지 자료 수집
      업무 자동화|엑셀·파일 자동 처리|보고서 자동 작성
      통계 기초|평균·분산·상관|데이터로 가설 확인하기
      분석 보고서|질문·근거·결론 구성|분석 결과 발표 자료 제작`),
    py3: L(`API와 JSON|HTTP 요청, 인증키 관리|공공 API 데이터 수집기
      DB 연동|SQL 기초, 파이썬에서 DB 쓰기|수집 데이터 저장·조회
      웹 서버 만들기|Flask·FastAPI, 라우팅|데이터를 보여 주는 웹 페이지
      REST API 제공|요청 검증, JSON 응답|내 데이터 API 만들기
      대시보드|상호작용 그래프|필터가 있는 대시보드 제작
      머신러닝 활용|학습·평가 데이터, 분류 모델|예측 기능 추가
      자동 실행과 알림|예약 실행, 메시지 보내기|매일 수집하는 프로그램
      배포|가상환경, 서버 실행|만든 서비스를 공개하기`),
    db: L(`데이터베이스와 테이블|관계형 DB 개념, 자료형|DB 접속, 테이블 만들기
      데이터 입력·수정·삭제|INSERT·UPDATE·DELETE, 커밋|학생 데이터 관리
      SELECT 기본|조건·정렬·중복 제거|조건에 맞는 자료 찾기
      함수 활용|문자·숫자·날짜·NULL 함수|출력 형식 바꾸기
      집계와 그룹|GROUP BY·HAVING|반별·과목별 통계
      조인|내부·외부 조인|학생·과목·성적 합쳐 보기
      서브쿼리|단일행·다중행, EXISTS|평균보다 높은 학생 찾기
      제약조건과 무결성|기본키·외래키·CHECK|잘못된 입력 막기
      뷰·시퀀스·인덱스|사용 목적과 만들기|자주 쓰는 조회를 뷰로 정리
      트랜잭션과 권한|커밋·롤백, GRANT|계좌 이체 처리 실습`),
    db2: L(`데이터 모델링|개체·속성·관계, ERD|요구사항을 ERD로 옮기기
      정규화|1~3정규형, 이상 현상|엑셀 자료를 테이블로 나누기
      고급 조회|분석 함수, 계층 질의|순위·누적 합계 구하기
      집합 연산과 복잡한 서브쿼리|UNION, WITH 절|단계별 통계 쿼리 작성
      PL/SQL 기초|블록·변수·제어문|성적 등급 처리 블록
      프로시저와 함수|매개변수, 예외 처리|반복 업무를 프로시저로 만들기
      커서와 트리거|행 단위 처리, 자동 실행|변경 이력 남기기
      인덱스와 실행 계획|탐색 방식, 비용|느린 쿼리 개선`),
    db3: L(`응용프로그램과 DB|접속 구조, 커넥션 풀|자바에서 DB 접속하기
      JDBC CRUD|PreparedStatement, SQL 삽입 방지|회원 관리 프로그램
      트랜잭션 연동|자동 커밋 해제, 롤백|주문 처리 구현
      매퍼 활용(MyBatis)|SQL 분리, 동적 SQL|검색 조건이 바뀌는 조회
      웹 화면 연동|요청에서 조회까지의 흐름|게시판 목록·상세 연결
      데이터 이관과 백업|가져오기·내보내기|CSV 자료 옮기기
      통계 화면|집계 쿼리와 차트|관리자 통계 화면 제작
      보안과 권한 관리|계정 분리, 암호화|개인정보 보호 적용`),
    ai: L(`인공지능 이해하기|머신러닝·딥러닝·생성형 AI 구분|생활 속 사례 찾기
      파이썬 복습|자료형·함수, 노트북 환경|데이터 처리 연습
      데이터 준비|수집·정리, 학습·평가 데이터 나누기|데이터셋 만들기
      지도 학습: 분류|특징과 정답, 결정 트리·KNN|붓꽃·타이타닉 분류
      지도 학습: 회귀|예측과 오차|가격 예측 모델
      모델 평가|정확도·정밀도·재현율, 과적합|모델 비교표 작성
      비지도 학습|군집화|고객 나누기
      신경망 기초|층·가중치·학습 과정|손글씨 숫자 인식
      생성형 AI 활용|프롬프트 구성, 한계와 검증|학습 도우미 프롬프트 만들기
      인공지능 윤리|편향, 저작권, 개인정보|사례 토론과 점검표 작성`),
    ai2: L(`딥러닝 개발 환경|텐서와 프레임워크|기본 모델 학습시키기
      이미지 분류|합성곱 신경망|사진 분류기 만들기
      전이 학습|사전 학습 모델 활용|적은 사진으로 분류기 만들기
      텍스트 처리|토큰화, 임베딩|리뷰 긍정·부정 판별
      객체 인식|검출 모델, 라벨링|사진 속 물체 찾기
      모델 개선|데이터 늘리기, 하이퍼파라미터|성능 비교 실험
      생성형 AI API|요청 구조, 비용과 키 관리|질의응답 프로그램
      결과 해석과 보고|오류 분석|실험 보고서 작성`),
    ai3: L(`AI 서비스 구조|모델·서버·화면의 역할|서비스 흐름도 그리기
      모델을 API로 제공하기|요청·응답 설계|예측 API 만들기
      웹 화면 연동|파일 업로드, 결과 표시|이미지 판별 웹 페이지
      문서 기반 질의응답(RAG)|검색과 생성 결합|학교 안내 챗봇 만들기
      음성·영상 활용|음성 인식, 카메라 입력|음성 명령 기능 추가
      데이터베이스 연동|이용 기록 저장|대화 이력 관리
      안전장치|입력 검사, 개인정보 보호|잘못된 답변 막기
      배포와 점검|서버 실행, 사용량 확인|서비스 공개 시험`),
    game: L(`게임 엔진과 프로젝트|엔진 화면 구성, 씬과 오브젝트|첫 씬 만들기
      게임 기획 기초|장르·규칙·재미 요소|한 장 기획서 작성
      스크립트 기초|변수·함수, 생명주기|오브젝트 움직이기
      입력과 캐릭터 조작|키보드·터치 입력|캐릭터 이동과 점프
      물리와 충돌|강체, 충돌체, 트리거|장애물과 아이템 획득
      프리팹과 생성·제거|재사용, 난수 배치|적과 총알 만들기
      애니메이션과 효과|상태 전환, 파티클|걷기·공격 동작 연결
      UI와 점수|캔버스, 버튼·텍스트|체력·점수 표시
      소리와 화면 전환|효과음, 씬 이동|시작·게임오버 화면
      빌드와 시험|플랫폼 설정|실행 파일 만들어 바꿔 해 보기`),
    game2: L(`코드 구조화|상속·인터페이스, 이벤트|캐릭터 공통 기능 정리
      적 인공지능|상태 기계, 길 찾기|추적·순찰하는 적
      데이터 관리|ScriptableObject, JSON|아이템·능력치 표 연결
      저장과 불러오기|저장 위치, 직렬화|이어하기 기능
      레벨 디자인|난이도 곡선, 동선|스테이지 2개 제작
      카메라와 연출|추적 카메라, 컷 연출|보스 등장 장면
      최적화|오브젝트 풀, 드로 콜|프레임 개선
      UI 심화|인벤토리, 해상도 대응|인벤토리 화면`),
    game3: L(`서버 연동 기초|요청·응답, 순위표 구조|점수 서버에 저장
      온라인 순위표|DB 설계, 부정 기록 막기|순위 화면 구현
      멀티플레이 기초|동기화, 호스트·클라이언트|두 명이 함께 움직이기
      모바일 대응|터치 조작, 화면 비율|가상 조이스틱
      3D·확장 현실 맛보기|3D 좌표, AR 구조|기존 게임을 3D로 바꾸기
      외부 자원 활용|에셋 관리, 사용 조건|그래픽·사운드 교체
      이용자 분석|플레이 기록, 균형 조정|기록을 바탕으로 난이도 조정
      출시 준비|스토어 자료, 심사 기준|소개 이미지와 설명 제작`),
    c: L(`C 언어 시작하기|컴파일 과정, 입출력|첫 프로그램 작성
      변수와 연산자|자료형, 형 변환|단위 변환 프로그램
      조건문|if·switch|학점 계산기
      반복문|for·while, 중첩|별 찍기와 구구단
      함수|선언·정의, 매개변수|기능별 함수 작성
      배열|1·2차원 배열|최댓값·정렬
      문자열|문자 배열, 문자열 함수|문자열 뒤집기
      포인터 기초|주소와 역참조|두 값 바꾸기
      구조체|사용자 정의 자료형|학생 정보 관리
      파일 입출력|열기·읽기·쓰기|성적 파일 저장`),
    c2: L(`포인터 심화|이중 포인터, 함수 포인터|계산기 메뉴 구현
      동적 메모리|malloc·free, 누수|크기가 변하는 배열
      연결 리스트|노드, 삽입·삭제|주소록 구현
      스택과 큐|구조와 활용|괄호 검사, 대기열
      정렬과 탐색|시간 복잡도|정렬 속도 비교
      재귀|호출 과정, 종료 조건|하노이 탑
      트리와 그래프|순회, 너비·깊이 탐색|미로 찾기
      여러 파일로 나누기|헤더, 빌드 과정|라이브러리 만들기`),
    c3: L(`하드웨어와 C|입출력 핀, 개발 보드|LED 제어
      센서 입력|아날로그·디지털 신호|온도·거리 측정
      모터와 출력 장치|PWM|센서로 모터 움직이기
      통신|시리얼, 블루투스·와이파이|측정값 보내기
      네트워크 프로그램|소켓|데이터 받는 서버
      C++로 넓히기|클래스와 객체|기존 코드를 클래스로 바꾸기
      알고리즘 응용|탐색·동적 계획법|대회 문제 풀이
      장치와 화면 연동|데이터 저장과 표시|측정값 그래프`),
    app: L(`앱 개발 환경|프로젝트 구조, 에뮬레이터|첫 앱 실행
      화면 구성|배치와 기본 위젯|로그인 화면 제작
      언어 기초|변수·함수·클래스|계산 기능 넣기
      이벤트 처리|클릭·입력|계산기 앱
      목록 화면|목록 위젯, 항목 배치|할 일 목록
      화면 이동|화면 사이 값 전달|상세 화면 연결
      데이터 저장|설정값, 내부 DB|메모 앱
      네트워크 통신|비동기, JSON|날씨 정보 표시
      권한과 기기 기능|카메라·위치|사진 메모
      앱 다듬기|아이콘, 다크 모드|설치 파일 만들기`),
    app2: L(`앱 구조 설계|화면과 로직 분리(MVVM)|메모 앱 구조 개선
      상태 관리|관찰 가능한 데이터|화면 자동 갱신
      내부 DB 심화|관계, 검색|가계부 앱
      서버 API 연동|인증, 오류 처리|게시판 앱
      백그라운드 작업|예약 실행, 알림|알림 받는 앱
      지도와 위치|지도 SDK|주변 장소 찾기
      애니메이션과 디자인|전환 효과, 디자인 규칙|화면 완성도 높이기
      테스트|기능·화면 시험|오류 목록 정리와 수정`),
    app3: L(`서버까지 만들기|앱·서버·DB 구조|간단한 API 서버
      회원과 인증|토큰, 안전한 저장|로그인 연동
      사진·파일 공유|업로드|사진 공유 기능
      푸시 알림|메시지 서비스|새 글 알림
      실시간 기능|실시간 DB|채팅 화면
      기기 연동|블루투스·센서|센서 값 표시
      AI 기능 넣기|기기·서버 모델|사진 판별 기능
      출시 준비|서명, 스토어 심사|배포 자료 제작`),
    gis: L(`공간정보 이해|좌표계, 벡터와 래스터|QGIS 설치, 지도 열기
      공간 데이터 수집|공공 공간데이터, 파일 형식|우리 지역 데이터 내려받기
      지도 표현|기호·색·라벨|주제도 만들기
      속성 데이터|테이블 결합, 필드 계산|인구 데이터 결합
      위치 데이터 만들기|주소 변환(지오코딩)|학교 주변 시설 지도
      공간 검색|포함·교차·거리|조건에 맞는 장소 찾기
      공간 분석 기초|버퍼, 중첩|편의시설 접근성 분석
      지도 배치와 보고|축척·범례·방위|분석 지도 출력`),
    gis2: L(`공간 분석 심화|밀도, 보간|열지도 제작
      네트워크 분석|최단 경로, 서비스 권역|통학로 분석
      래스터와 위성영상|밴드, 식생 지수|토지 피복 비교
      파이썬 공간 처리|GeoPandas|분석 과정 자동화
      공간 데이터베이스|공간 자료형, 공간 질의|PostGIS 조회
      드론·3D 데이터|점군, 정사영상|3D 지도 살펴보기
      입지 분석|다기준 평가|최적 입지 제안
      분석 보고|근거와 한계 정리|발표 자료 제작`),
    gis3: L(`웹 지도 시작|지도 라이브러리, 타일|웹 페이지에 지도 넣기
      데이터 올리기|GeoJSON, 마커·팝업|시설 정보 지도
      공공 API 연동|브이월드·공공데이터|실시간 정보 표시
      공간 DB와 서버|공간 질의 API|주변 검색 기능
      지도 화면 기능|필터, 범례, 측정|사용자 조작 추가
      모바일 위치 활용|현재 위치, 권한|내 주변 안내
      시각화 심화|열지도, 시간 변화|변화 보여 주는 지도
      배포|서버·호스팅|서비스 공개`),
    cert: L(`시험 안내와 수준 진단|출제 기준, 배점과 합격선|진단 문제 풀이
      핵심 개념 1|자주 나오는 기초 이론|개념 확인 문제
      핵심 개념 2|틀리기 쉬운 이론|개념 비교표 작성
      코드 읽기|변수 추적, 출력 결과 예측|출력값 쓰기 문제
      제어문·배열 유형|반복·조건 추적|빈칸 채우기
      함수·객체 유형|호출 순서, 상속|실행 순서 따라가기
      SQL 유형|조회·조작·정의문|쿼리 작성 문제
      단답·용어|주요 용어 정리|용어 암기 점검
      기출 유형 풀이|유형별 접근법|최근 기출 풀이`),
    cert2: L(`고난도 코드 분석|재귀, 다형성, 포인터|긴 코드 추적
      SQL 심화|조인·서브쿼리·집계|복합 쿼리 작성
      알고리즘 유형|정렬·탐색|순서 추적 문제
      오답 유형 분석|실수 원인 나누기|개인 오답 노트
      시간 관리|풀이 순서 정하기|제한 시간 풀이
      신기술·용어 보강|최근 출제 경향|용어 시험
      약점 보완 1|개인별 취약 단원|맞춤 문제
      약점 보완 2|취약 유형 반복|재시험`),
    job: L(`진로와 직무 이해|직무별 하는 일과 역량|희망 직무 조사
      나의 강점 찾기|경험 정리(STAR)|경험 목록 작성
      기업 분석|채용 공고 읽기|지원 기업 조사표
      이력서|항목별 작성 원칙|이력서 초안
      자기소개서|질문 의도, 근거 있는 글|문항별 작성
      포트폴리오 구성|프로젝트 설명 구조|대표 작품 정리
      면접 기초|태도, 답변 구조|1분 자기소개
      인성 면접|자주 나오는 질문|짝 모의 면접
      직무 면접|기술 질문 대비|직무 질문 답변`),
    job2: L(`기업별 맞춤 지원서|공고와 경험 연결|지원서 고쳐 쓰기
      포트폴리오 고도화|성과와 역할 드러내기|피드백 반영
      기술 면접 심화|핵심 개념 설명|화이트보드 설명
      과제·코딩 시험|문제 접근법|시간 안에 풀기
      토론·발표 면접|주장과 근거|모의 토론
      상황 면접|갈등·문제 해결|역할극
      영상 면접|시선·목소리|녹화 후 분석
      직장 예절과 근로 기초|근로계약, 의사소통|사례 풀이`)
  };
  const proj = w => L(`팀 구성과 주제 정하기|역할 나누기, 비슷한 ${w} 조사|주제 후보 비교, 기획서 작성
    요구사항 정리|기능 목록, 우선순위와 일정|기능 명세서와 일정표 작성
    화면·흐름 설계|사용자 흐름, 화면 설계도|주요 화면 시안 제작
    데이터와 구조 설계|저장할 자료, 모듈 구성|설계도 작성과 검토
    협업 환경 만들기|Git 브랜치, 코드 규칙|팀 저장소와 기본 틀 구성
    핵심 기능 개발 1|가장 중요한 기능부터 완성하기|역할별 구현, 매일 진행 공유
    핵심 기능 개발 2|기능 사이의 연결|역할별 구현, 코드 리뷰
    중간 점검|진행 상황과 위험 요소|중간 시연, 계획 조정
    기능 통합|합치는 순서, 충돌 해결|전체 흐름 연결
    시험과 오류 수정|시험 항목 만들기|오류 목록 작성과 수정
    완성도 높이기|사용성·예외 처리|다른 팀 의견 받아 개선
    공개와 문서화|실행·배포 방법, 설명서|배포, 사용 설명서 작성`);
  const projUp = w => L(`기존 결과물 진단|사용자 의견, 코드 점검 기준|개선 목록과 우선순위 작성
    구조 개선|중복 제거, 역할 분리|핵심 코드 다시 정리
    새 기능 기획|필요성과 효과 판단|추가 기능 설계
    새 기능 개발 1|기존 기능과의 연결|역할별 구현
    새 기능 개발 2|예외 상황 처리|구현과 코드 리뷰
    보안과 개인정보|취약점 점검|점검표로 수정
    성능 개선|느린 곳 찾기|개선 전후 비교
    시험 자동화|반복 시험 줄이기|주요 기능 시험 작성
    운영과 공개|배포, 이용 기록|실제 이용자에게 공개
    의견 반영|이용자 의견 정리|수정판 배포
    대회·외부 발표 준비|심사 기준, 발표 구성|발표 자료와 시연 영상 제작
    포트폴리오 완성|역할·문제 해결 과정 정리|${w} 소개 문서 작성`);
  const certMock = L(`실전 모의고사 1|시험과 같은 조건|풀이와 채점
    모의고사 1 해설|오답 원인 분석|틀린 유형 다시 풀기
    실전 모의고사 2|시간 배분 점검|풀이와 채점
    모의고사 2 해설|자주 틀리는 부분|유사 문제 풀이
    최근 기출 집중|출제 경향|최근 회차 풀이
    실전 모의고사 3|합격 가능성 점검|풀이와 채점
    개인별 약점 정리|마지막 점검표|취약 유형 집중 풀이`);
  const jobReal = L(`실전 모의 면접 1|실제와 같은 진행|면접관 피드백
    답변 고치기|피드백 정리|답변 다시 쓰기
    실전 모의 면접 2|꼬리 질문 대비|녹화와 분석
    지원 서류 최종 점검|오탈자·일관성|서류 완성
    기업별 모의 면접|기업 맞춤 질문|지원 기업별 연습
    합격 이후 준비|근로계약, 직장 적응|사례 나눔`);

  // 길: re 과목을 알아보는 말, st 1~3차 [과정 이름, 내용, 목표, 그 단계를 뜻하는 말], w 만들 결과물
  const T = [
    { id: 'spring', re: /spring|스프링|응용\s*프로그래밍/i, w: '웹 서비스', st: [['Spring Boot 웹 개발', U.spring, 'Spring Boot로 DB와 연결된 웹 서비스를 처음부터 끝까지 만든다'], ['Spring Boot 심화', U.spring2, 'JPA·보안·API 설계를 익혀 실무 수준의 서버를 만든다'], ['화면·서버 연동 확장', U.link, 'Vue 화면과 Spring Boot 서버를 나누어 만들고 연결한다', /vue|뷰|rest|연동/i]] },
    { id: 'jsp', re: /jsp|서블릿|servlet/i, w: '웹 서비스', st: [['JSP·서블릿 웹 개발', U.jsp, '웹의 동작 원리를 이해하고 JSP·서블릿으로 DB와 연결된 게시판을 만든다'], ['Spring Boot 웹 개발', U.spring, 'JSP·서블릿 경험을 바탕으로 Spring Boot 구조에 맞춰 웹 서비스를 만든다', /spring|스프링|boot|부트/i], ['화면·서버 연동 확장', U.link, 'Vue 화면과 Spring Boot 서버를 나누어 만들고 연결한다', /vue|뷰|rest|api|연동/i]] },
    { id: 'vue', re: /vue|뷰(?=\s|$|\.)|react|리액트/i, w: '웹 서비스', st: [['Vue 화면 개발', U.vue, 'Vue로 여러 화면이 이어지는 웹 앱을 만든다'], ['Vue 심화', U.vue2, '재사용과 성능을 생각하는 화면을 만든다'], ['화면·서버 연동 확장', U.link, 'Vue 화면을 Spring Boot 서버와 연결한다', /spring|스프링|서버|연동/i]] },
    { id: 'ai', re: /인공지능|(^|[^a-z])ai([^a-z]|$)|머신러닝|딥러닝/i, w: 'AI 서비스', st: [['인공지능 이해와 활용', U.ai, '데이터를 준비해 모델을 만들고 생성형 AI를 올바르게 활용한다'], ['딥러닝 심화', U.ai2, '이미지·글을 다루는 모델을 만들고 성능을 개선한다', /딥러닝/], ['AI 서비스 연동', U.ai3, '모델을 웹 화면·서버와 연결해 서비스로 만든다', /서비스|연동|챗봇/]] },
    { id: 'py', re: /파이썬|python/i, w: '프로그램', st: [['파이썬 전체 과정', U.py, '파이썬 문법을 고루 익혀 필요한 프로그램을 스스로 만든다'], ['파이썬 데이터 분석', U.py2, '데이터를 정리·분석해 근거 있는 결론을 낸다', /데이터|분석/], ['파이썬 웹·AI 연동', U.py3, '파이썬 프로그램을 API·웹·DB와 연결한다', /웹|api|flask|연동/i]] },
    { id: 'db', re: /데이터베이스|sql|(^|[^a-z])db([^a-z]|$)|오라클|oracle/i, w: '데이터 관리 시스템', st: [['데이터베이스와 SQL', U.db, 'SQL로 자료를 저장·조회하고 표를 설계한다'], ['DB 설계와 PL/SQL', U.db2, '모델링과 PL/SQL로 튼튼한 데이터베이스를 만든다', /pl.?sql|설계|모델링/i], ['응용프로그램 DB 연동', U.db3, '데이터베이스를 프로그램·웹 화면과 연결한다', /연동|jdbc/i]] },
    { id: 'java', re: /자바(?!스크립트)|java(?!\s*script)/i, w: '프로그램', st: [['Java 전체 과정', U.java, '객체지향을 이해하고 Java로 콘솔 프로그램을 만든다'], ['Java 심화', U.java2, '컬렉션·스트림·DB 연동을 활용해 짜임새 있는 프로그램을 만든다'], ['Java 웹 연동(JSP·서블릿)', U.jsp, 'Java를 웹으로 넓혀 DB와 연결된 웹 서비스를 만든다', /jsp|서블릿|웹/i]] },
    { id: 'front', re: /html|css|자바스크립트|javascript|웹\s*(서비스|개발|페이지|프로그래밍|디자인)|홈페이지|풀스택|프런트|프론트/i, w: '웹 서비스', st: [['웹 화면 개발', U.front, 'HTML·CSS·JavaScript로 움직이는 웹 화면을 만든다'], ['JavaScript 심화', U.front2, '비동기 처리와 개발 도구를 익혀 완성도 높은 화면을 만든다', /javascript|자바스크립트/i], ['Vue 화면 개발', U.vue, '프레임워크로 여러 화면이 이어지는 웹 앱을 만든다', /vue|뷰|react/i]] },
    { id: 'game', re: /게임|유니티|언리얼|unity|unreal/i, w: '게임', st: [['게임 제작 전체 과정', U.game, '기획부터 빌드까지 작은 게임 한 편을 완성한다'], ['게임 제작 심화', U.game2, '적 인공지능·저장·최적화를 적용해 게임의 깊이를 더한다'], ['온라인·플랫폼 확장', U.game3, '게임을 서버·모바일 환경으로 넓힌다', /온라인|서버|모바일|멀티/]] },
    { id: 'app', re: /(^|[\s·])앱|모바일|안드로이드|android|flutter|플러터|ios/i, w: '앱', st: [['모바일 앱 전체 과정', U.app, '화면·저장·통신을 갖춘 앱을 만든다'], ['앱 개발 심화', U.app2, '구조와 상태 관리를 익혀 유지하기 좋은 앱을 만든다'], ['앱·서버 연동 확장', U.app3, '앱을 서버·알림·AI 기능과 연결한다', /서버|연동/]] },
    { id: 'gis', re: /공간정보|gis|지도|드론/i, w: '공간정보 서비스', st: [['공간정보 전체 과정', U.gis, '공간 데이터를 모아 지도로 표현하고 분석한다'], ['공간 분석 심화', U.gis2, '여러 분석 기법으로 지역 문제의 답을 찾는다', /분석/], ['웹 지도 연동', U.gis3, '공간 데이터를 웹 지도 서비스로 만든다', /웹|연동/]] },
    { id: 'c', re: /(^|[^a-z])c\s*(언어|\+\+|프로그래밍)|씨언어|아두이노|임베디드/i, w: '프로그램', st: [['C 언어 전체 과정', U.c, 'C 언어 문법을 고루 익혀 프로그램을 작성한다'], ['C 언어와 자료구조', U.c2, '포인터와 자료구조로 효율적인 프로그램을 만든다', /자료구조|알고리즘/], ['하드웨어·C++ 확장', U.c3, 'C 언어를 장치 제어와 C++로 넓힌다', /아두이노|임베디드|\+\+/]] }
  ];
  const CERT = { id: 'cert', w: '시험', st: [['자격증 핵심 이론과 유형', U.cert, '출제 유형을 익혀 합격에 필요한 기초를 갖춘다'], ['고난도·약점 보완', U.cert2, '어려운 유형과 약점을 보완한다'], ['실전 모의고사', certMock, '실전과 같은 조건에서 합격선을 안정적으로 넘긴다']], end: certMock };
  const JOB = { id: 'job', w: '취업', st: [['취업 준비 전체 과정', U.job, '직무를 이해하고 지원 서류와 면접을 준비한다'], ['직무·기업 맞춤 심화', U.job2, '지원 기업에 맞춰 서류와 면접을 다듬는다'], ['실전 면접', jobReal, '실제와 같은 면접으로 자신감을 기른다']], end: jobReal };
  const NAME = ['', '1차 전체 과정', '2차 응용·심화', '3차 확장·연동', '4차 실전 프로젝트', '5차 이상 프로젝트 고도화'];
  const track = s => /자격|기능사|산업기사|기사(?!님)|시험\s*대비/.test(s) ? CERT : /면접|취업|이력서|자기소개서/.test(s) ? JOB : T.map(t => [t, s.search(t.re)]).filter(x => x[1] >= 0).sort((a, b) => (a[0].id === 'front') - (b[0].id === 'front') || a[1] - b[1])[0]?.[0] || null; // 먼저 나온 과목을 따른다. ‘웹 개발’처럼 넓은 말은 맨 나중에 본다
  const depth = s0 => { const s = s0.replace(/응용\s*프로그래밍/g, ''); return /고도화/.test(s) ? 5 : /프로젝트|실전|캡스톤/.test(s) ? 4 : /확장|연동|융합|Ⅲ|III|(^|[^\d])3\s*(차|단계|$)/.test(s) ? 3 : /심화|응용|고급|중급|Ⅱ|II|(^|[^\d])2\s*(차|단계|$)/.test(s) ? 2 : 1; };
  const base = s => s.replace(/\s*(심화|응용|고급|중급|기초|기본|입문|확장|과정|[ⅠⅡⅢⅣ]+|\d\s*(차|단계))(?=\s|$|[ⅠⅡⅢⅣ])/g, '').trim() || s;
  // 목록에 없는 과목은 키워드로 단계에 맞는 내용을 짠다
  const own = (title0, keys, n) => { const title = base(title0), K = keys.length ? keys : [title || '수업'], F = [['', '기본 개념과 쓰임', '예제 따라 하며 익히기'], [' 활용', '사용 방법과 주의할 점', '단계별 실습 과제']], F2 = [[' 응용', '원리를 깊이 살펴보기', '응용 과제 해결하기'], [' 문제 해결', '자주 생기는 문제와 해결법', '사례를 분석하고 고쳐 보기']], F3 = [[' 확장', '다른 기술·분야와 연결하기', '연결해서 새로운 결과물 만들기'], [' 변형', '조건을 바꾸어 적용하기', '변형 과제 제작']]; return K.flatMap(k => [F, F2, F3][n - 1].map(([a, c, p]) => ({ t: k + a, c, p }))); };
  function stage(tr, n, title, keys) { // n차 과정의 이름·내용·목표
    const w = tr?.w || '작품'; if (tr?.end && n >= 4) return { name: `${tr.w} 최종 대비`, l: tr.end, goal: tr.st[2][2], keys: ['실전 연습', '피드백', '최종 점검'] };
    if (n >= 5) return { name: '프로젝트 고도화', l: projUp(w), goal: `완성한 ${w}를 고쳐 실제로 쓰이는 수준으로 끌어올린다`, keys: ['구조 개선', '새 기능 개발', '보안·성능', '공개 운영', '포트폴리오'] };
    if (n === 4) return { name: `${w} 실전 프로젝트`, l: proj(w), goal: `팀으로 ${w}를 기획·개발·공개하고 포트폴리오를 완성한다`, keys: ['기획', '설계', '협업 개발', '통합·시험', '발표'] };
    if (!tr) { const b = base(title); return { name: `${b} ${['', '전체 과정', '심화', '확장'][n]}`, l: own(title, keys, n), goal: ['', `${b}의 기본 개념을 고루 익힌다`, `${b}에서 배운 것을 여러 상황에 응용한다`, `${b}의 내용을 다른 분야와 연결해 넓힌다`][n], keys }; }
    const s = tr.st[n - 1]; return { name: s[0], l: s[1], goal: s[2], keys: s[1].map(x => x.t.replace(/\(.*?\)|기초$|시작하기$/g, '').trim()).filter(x => !/환경|맛보기|이해$/.test(x)).slice(0, 7) };
  }
  // 선행강좌와 제목으로 어느 길의 몇 차 과정인지 정한다
  function locate({ title = '', keys = [], prev = null, step = 0 }) {
    const me = track(title) || track(keys.join(' ')), hint = depth(title); if (!prev) return { tr: me, n: step || hint };
    const pt = chain(prev) || me, pn = prev.step || stepOf(prev), nx = Math.min(5, pn + 1); if (step) return { tr: pt || me, n: step, pt, pn };
    if (me && pt && me !== pt) { const i = pt.st.findIndex(s => s[3]?.test(title)); if (hint < 4) return i >= 0 ? { tr: pt, n: i + 1, pt, pn } : { tr: me, n: hint, pt, pn }; return { tr: pt, n: hint, pt, pn }; }
    return { tr: pt || me, n: Math.max(nx, hint), pt, pn };
  }
  // 선행강좌가 다른 과목에서 이어져 온 것이면(JSP → Spring Boot) 처음 과목의 길을 따른다
  const chain = k => { const own = track(k.title || '') || track((k.keys || []).join(' ')), x = String(k.aim || '').match(/선행강좌 ‘(.+?)’/), pt = x && track(x[1]); return pt && (!own || own === pt || pt.st.some((s, i) => i && s[3]?.test(k.title))) ? pt : own; };
  // 이미 만든 강좌가 몇 차였는지: 계획서에 적힌 단계 → 제목 → 수업 내용의 순서로 본다
  function stepOf(k) {
    const m = String(k.aim || '').match(/(\d)차 과정/); if (m) return Number(m[1]); const d = depth(k.title || ''); if (d > 1) return d; const x = String(k.aim || '').match(/선행강좌 ‘(.+?)’/); const tr = track(k.title || ''); if (x) { const pt = track(x[1]); if (pt) { const i = pt.st.findIndex(s => s[3]?.test(k.title)); return i > 0 ? i + 1 : Math.min(5, depth(x[1]) + 1); } } return tr ? 1 : d;
  }

  // ── 수업일 수에 맞추기. 칸 하나가 수업 하루다: { u:[묶은 단원], j:몇 번째 날, k:종류 }
  const nm = s => String(s).toLowerCase().replace(/[\s·,()‘’'"]/g, ''), text = x => nm(x.t + x.c + x.p), has = (x, w) => { const k = nm(w); return k.length > 1 && (text(x).includes(k) || nm(x.t).length > 2 && k.includes(nm(x.t))); };
  const RANK = x => /환경|맛보기|시작하기/.test(x.t) ? 2 : 1;
  function spread(l, m) { // 단원 l을 m일에 나눈다
    if (m <= 0) return []; if (m >= l.length) { const cnt = l.map(() => 1), ord = l.map((x, i) => i).filter(i => RANK(l[i]) === 1); for (let r = m - l.length, i = 0; r > 0; r--, i++) { const o = ord.length ? ord : l.map((_, i) => i), s = Math.min(r + i, o.length); cnt[o[Math.floor((i % o.length) * o.length / (m - l.length < o.length ? m - l.length : o.length))]]++; } return l.flatMap((x, i) => Array.from({ length: cnt[i] }, (_, j) => ({ u: [x], j, k: 'u' }))); }
    return Array.from({ length: m }, (_, i) => ({ u: l.slice(Math.floor(i * l.length / m), Math.floor((i + 1) * l.length / m)), j: 0, k: 'u' }));
  }
  function view(s, h) { // 칸 → 교육내용과 세부내용
    if (s.title !== undefined) return { title: s.title.slice(0, 60), detail: s.detail !== undefined ? s.detail : lines(h, [`${s.title} 개념과 예제 살펴보기`, `${s.title} 실습과 개별 피드백`], s.r) };
    const u = s.u, a = u[0]; if (u.length === 1) { if (!s.j) return { title: a.t, detail: lines(h, [a.c, a.p], s.r, a.plain || s.k !== 'u') }; return { title: `${a.t} ${s.j === 1 ? '실습' : `응용 과제${s.j > 2 ? ' ' + (s.j - 1) : ''}`}`, detail: lines(h, s.j === 1 ? [`${a.t}: 오류 유형과 해결 방법`, `${a.p} (혼자 힘으로 완성)`] : ['요구사항이 바뀐 과제 분석', `${a.t} 응용 과제 구현, 코드 리뷰`], s.r) }; }
    let t = u.map(x => x.t).join(', '); if (t.length > 60) t = u.slice(0, 2).map(x => x.t).join(', ') + ' 외'; return { title: t.slice(0, 60), detail: lines(h, [u.map(x => x.c.split(', ')[0]).join(', '), u.map(x => x.p.split(', ')[0]).slice(-2).join(', ')], s.r, a.plain) };
  }
  const lines = (h, [a, b], r = 0, plain) => { if (h < 2) return `${a}, ${b} (${h}h)`; const x = Math.max(1, Math.min(h - 1, Math.floor(h / 2) - r)); return plain ? `${a} (${x}h)\n${b} (${h - x}h)` : `이론: ${a} (${x}h)\n실습: ${b} (${h - x}h)`; };
  /** 초안 만들기. prev는 선행강좌(없으면 null), step은 직접 고른 단계(0이면 자동) */
  function draft({ title, keys = [], n, prev = null, step = 0, follow = true }) {
    const at = locate({ title, keys, prev, step }), S = stage(at.tr, at.n, title, keys), note = []; let l = S.l.map(x => ({ ...x })); if (at.n >= 4) l.forEach(x => x.plain = 1);
    const seen = (prev?.days || []).map(d => ({ t: d.title || '', c: d.detail || '', p: '' })), nx = at.n < 5 && follow ? stage(at.tr, at.n + 1, title, keys) : null;
    if (seen.length && at.n < 4) { const dup = l.filter(x => seen.some(y => nm(x.t).length > 3 && nm(y.t).includes(nm(x.t)))); if (dup.length && dup.length <= l.length - 4) { l = l.filter(x => !dup.includes(x)); note.push(`선행강좌에서 배운 내용은 뺐습니다: ${dup.map(x => x.t).join(', ')}`); } }
    let miss = []; if (seen.length && at.pt && at.pn <= 3 && at.n > at.pn) { const all = nm(seen.map(y => y.t + y.c).join('')); miss = at.pt.st[at.pn - 1][1].filter(x => RANK(x) === 1 && !all.includes(nm(x.t)) && !x.t.split(/[·,()와과 ]+/).some(w => w.length > 2 && all.includes(nm(w)))).slice(0, 3); if (miss.length) note.push(`선행강좌 계획서에 없던 내용은 첫 시간에 보충합니다: ${miss.map(x => x.t).join(', ')}`); }
    keys.filter(k => at.tr && !l.some(x => has(x, k)) && !at.tr.re?.test(k)).slice(0, 6).forEach(k => { const f = find(k); l.push(f ? { ...f } : { t: k, c: `${k} 개념과 쓰임`, p: `${k} 실습 과제` }); });
    const big = at.n >= 4, core = l.length, open = prev ? { t: '선행 내용 복습과 과정 안내', c: `‘${prev.title}’ 핵심 정리${miss.length ? `, 보충: ${miss.map(x => x.t).join(', ')}` : ''}`, p: '복습 과제로 수준 확인, 이번 과정 목표 정하기' } : { t: '오리엔테이션', c: '과정 안내와 전체 흐름, 수준 확인', p: `${l[0]?.t || title} 준비, 목표 정하기` };
    const mini = { t: '미니 프로젝트', c: '배운 내용을 묶은 주제 정하기와 설계', p: `작은 ${at.tr?.w || '작품'} 만들기` }, end = { t: big ? '최종 발표와 회고' : '결과 발표와 정리', c: '결과물 시연, 상호 평가', p: `${big ? '포트폴리오 정리' : '배운 내용 정리'}${nx && !at.tr?.end ? `, 다음 과정(${nx.name}) 안내` : ''}` };
    if (at.tr?.end) { mini.t = at.tr.id === 'cert' ? '모의 시험' : '모의 면접'; mini.c = '실전과 같은 조건으로 진행'; mini.p = '결과 분석과 개별 피드백'; end.t = '최종 점검'; end.c = '개인별 약점 정리'; end.p = '마지막 정리와 다음 준비 안내'; }
    const M = n - (n >= 8 || prev && n >= 4 ? 1 : 0) - (n >= 4 ? 1 : 0) - (big || n < 6 ? 0 : 1); if (M > 0 && M * 2 < l.length) { l = Array.from({ length: M * 2 }, (_, i) => l[Math.floor(i * l.length / (M * 2))]); note.push('수업일이 적어 꼭 필요한 내용만 골랐습니다.'); }
    const o = n >= 8 || prev && n >= 4 ? 1 : 0, e = n >= 4 ? 1 : 0, q = big || n < 6 ? 0 : (n >= 16 ? Math.min(4, Math.round(n * .15)) : 1) + (!follow && n >= 10 ? 1 : 0); if (!follow && q > 1 && !at.tr?.end) note.push('이 강의로 끝나는 과정이라 마무리 프로젝트를 하루 늘렸습니다.');
    const slots = [...(o ? [{ u: [open], j: 0, k: 'open' }] : []), ...spread(l, n - o - e - q), ...Array.from({ length: q }, (_, i) => ({ u: [q > 1 ? { ...mini, t: `${mini.t} ${i + 1}`, ...(i ? { c: '진행 점검과 막힌 부분 해결', p: i === q - 1 ? '완성과 오류 수정' : '핵심 기능 구현' } : {}) } : mini], j: 0, k: 'proj' })), ...(e ? [{ u: [end], j: 0, k: 'end' }] : [])].slice(0, n);
    const road = at.tr || keys.length ? [1, 2, 3, 4, 5].map(i => ({ i, name: stage(at.tr, i, title, keys).name })) : [1, 2, 3, 4, 5].map(i => ({ i, name: stage(null, i, title, keys).name }));
    return { n: at.n, next: nx && !at.tr?.end ? nx.name : '', known: !!at.tr, name: S.name, goal: S.goal, keys: S.keys, note, road: follow ? road : road.filter(x => x.i <= at.n), slots, tr: at.tr, title };
  }
  const POOL = () => Object.values(U).flat(); function find(w) { const k = nm(w); if (k.length < 2) return null; return POOL().find(x => nm(x.t).includes(k)) || POOL().find(x => k.length > 2 && nm(x.c).includes(k)) || null; }

  // ── 수정 요청 적용. 정해진 말투를 알아듣는다. 알아듣지 못한 줄은 그대로 돌려준다
  const label = s => nm(s.title ?? s.u.map(x => x.t).join(' ')), hit = (s, w) => { const k = nm(w); if (k.length < 2) return false; return label(s).includes(k); };
  function edit(dr, req, dates) {
    let S = dr.slots.map(s => ({ ...s, u: s.u ? [...s.u] : undefined })); const N = S.length, done = [], no = [];
    const mk = w => { const f = find(w); return f && nm(f.t) === nm(w) ? { u: [f], j: 0, k: 'u', fix: 1 } : { u: [f ? { ...f, t: w } : { t: w, c: `${w} 개념과 쓰임`, p: `${w} 실습 과제` }], j: 0, k: 'u', fix: 1 }; };
    const shrink = () => { while (S.length > N) { let i = S.map(s => s.k === 'u' && !s.fix && s.j > 0).lastIndexOf(true); if (i >= 0) { S.splice(i, 1); continue; } let b = -1, bl = 99; for (let x = 0; x < S.length - 1; x++) if ([S[x], S[x + 1]].every(s => s.k === 'u' && s.u && !s.fix && s.title === undefined)) { const c = S[x].u.length + S[x + 1].u.length; if (c < bl) { bl = c; b = x; } } if (b >= 0) { S[b] = { u: [...S[b].u, ...S[b + 1].u], j: 0, k: 'u' }; S.splice(b + 1, 1); continue; } i = S.findIndex((s, x) => x > 0 && s.k !== 'end' && !s.fix); S.splice(i < 0 ? S.length - 2 : i, 1); } };
    const grow = at => { while (S.length < N) { let i = S.findIndex(s => s.u?.length > 1); if (i >= 0) { const u = S[i].u; S.splice(i, 1, { ...S[i], u: u.slice(0, Math.ceil(u.length / 2)) }, { ...S[i], u: u.slice(Math.ceil(u.length / 2)) }); continue; } const c = S.map((s, x) => x).filter(x => S[x].k === 'u' && S[x].u); if (!c.length) { S.splice(Math.max(1, S.length - 1), 0, mk('종합 실습')); continue; } const x = c.sort((a, b) => S[a].j - S[b].j || Math.abs(a - at) - Math.abs(b - at))[0], t = S[x].u[0].t; if (RANK(S[x].u[0]) > 1 && c.some(y => RANK(S[y].u[0]) === 1)) { const y = c.filter(y => RANK(S[y].u[0]) === 1)[0]; S.splice(y + 1, 0, { u: S[y].u, j: S[y].j + 1, k: 'u' }); continue; } let z = x; while (S[z + 1]?.u?.[0].t === t) z++; S.splice(z + 1, 0, { u: S[x].u, j: S[z].j + 1, k: 'u' }); } };
    const idx = r => { let m = r.match(/(\d{1,3})\s*(?:회\s*차|일\s*차|차시|번째|회)/); if (m) return m[1] >= 1 && m[1] <= N ? m[1] - 1 : -2; m = r.match(/(\d{1,2})\s*[\/.월]\s*(\d{1,2})\s*일?/); if (m) { const i = dates.findIndex(d => Number(d.slice(5, 7)) === +m[1] && Number(d.slice(8)) === +m[2]); return i < 0 ? -2 : i; } return /마지막\s*(날|시간|회차|수업)/.test(r) ? N - 1 : /첫\s*(날|시간|회차|수업)/.test(r) ? 0 : -1; };
    const cutw = s => s.replace(/^[\s"'‘’“”:,]+|[\s"'‘’“”.,!~]+$/g, '').replace(/\s*(내용|부분|수업|단원|강의)$/, '').replace(/(을|를|은|는|이|가|도)$/, (a, b, i, t) => t.length > 2 ? '' : a).trim(), DO = '(?:해|시켜|하면|했으면)?\\s*(?:줘|주세요|주시고|줄래|좋겠어|좋겠습니다|요)?', NUM = { 하루: 1, 이틀: 2, 사흘: 3, 나흘: 4, 한: 1, 두: 2, 세: 3, 네: 4 };
    const POS = '(?:\\d{1,3}\\s*(?:회\\s*차|일\\s*차|차시|번째\\s*(?:날|수업|시간)?|회)|\\d{1,2}\\s*(?:/|월)\\s*\\d{1,2}\\s*일?|마지막\\s*(?:날|시간|회차|수업)|첫\\s*(?:날|시간|회차|수업))';
    function one(r) {
      let m, i;
      if ((m = r.match(new RegExp(`^(${POS})\\s*(?:와|과|이랑|랑|하고|,)\\s*(${POS}).*(?:바꿔|바꾸|교환|맞바꿔|순서)`)))) { const a = idx(m[1]), b = idx(m[2]); if (a < 0 || b < 0) return 0; [S[a], S[b]] = [S[b], S[a]]; return `${a + 1}회차와 ${b + 1}회차의 순서를 바꿨습니다`; }
      if ((m = r.match(new RegExp(`^(${POS})\\s*(?:의|에)?\\s*(?:세부\\s*내용|세부내용|상세|방법)\\s*(?:을|를|은|는|:)?\\s*(.+?)(?:\\s*(?:으로|로)\\s*(?:바꿔|변경|수정|고쳐|해).*)?$`)))) { i = idx(m[1]); if (i < 0) return 0; const v = view(S[i], 2); S[i] = { ...S[i], title: v.title, detail: cutw(m[2]).split(/\s*[;\/]\s*/).join('\n'), fix: 1 }; return `${i + 1}회차 세부내용을 바꿨습니다`; }
      if ((m = r.match(new RegExp(`^(${POS})\\s*(?:앞|뒤|다음|전|후)\\s*(?:에|으로)?\\s*(.+?)\\s*(?:을|를)?\\s*(?:추가|넣어|넣고|삽입).*$`)))) { i = idx(m[1]); if (i < 0) return 0; const w = cutw(m[2]); if (!w) return 0; S.splice(/앞|전/.test(r.slice(m[1].length, m[1].length + 3)) ? i : i + 1, 0, mk(w)); shrink(); return `‘${w}’을(를) 넣었습니다`; }
      if ((m = r.match(new RegExp(`^(${POS})\\s*(?:은|는|을|를|의|:|에|에는)?\\s*(?:(?:제목|내용|수업)\\s*(?:은|는|을|를)?\\s*)?(?:빼|삭제|제외|없애|지워)`)))) { i = idx(m[1]); if (i < 0) return 0; const t = view(S[i], 2).title; S.splice(i, 1); grow(i); return `${i + 1}회차 ‘${t}’을(를) 뺐습니다`; }
      if ((m = r.match(new RegExp(`^(${POS})\\s*(?:은|는|을|를|의|:|에|에는)?\\s*(?:(?:제목|내용|수업)\\s*(?:은|는|을|를)?\\s+)?(.+?)\\s*(?:(?:으로|로)\\s*(?:바꿔|바꾸|변경|수정|고쳐|교체|해|하자|하고).*|(?:을|를)?\\s*(?:넣어|추가|진행).*)?$`)))) { i = idx(m[1]); if (i < 0) return 0; const w = cutw(m[2]); if (!w || /^(더|좀|너무|조금)/.test(w) || /(줘|주세요|좋겠어|좋겠다|했으면)$/.test(w)) return 0; S[i] = { ...mk(w), k: S[i].k }; return `${i + 1}회차를 ‘${w}’(으)로 바꿨습니다`; }
      if (/(쉽게|쉬운|기초\s*위주|천천히|난이도.*(낮|내려))/.test(r)) { const u = S.map((s, x) => x).filter(x => S[x].k === 'u' && S[x].u && !S[x].fix), k = Math.max(1, Math.round(u.length * .2)); u.slice(-k).reverse().forEach(x => S.splice(x, 1)); grow(0); return '뒤쪽의 어려운 내용을 줄이고 앞부분 실습을 늘렸습니다'; }
      if (/(어렵게|어려운|수준.*(높|올)|난이도.*(높|올)|심화.*(추가|늘|위주))/.test(r)) { if (!dr.tr || dr.n > 2) return 0; const more = stage(dr.tr, dr.n + 1, dr.title, []).l.filter(x => RANK(x) === 1 && !S.some(s => s.u?.some(y => y.t === x.t))).slice(0, 2); let x = S.findIndex(s => s.k !== 'u' && s.k !== 'open'); if (x < 0) x = S.length; S.splice(x, 0, ...more.map(y => ({ u: [y], j: 0, k: 'u', fix: 1 }))); shrink(); return `다음 단계 내용을 앞당겨 넣었습니다: ${more.map(y => y.t).join(', ')}`; }
      if (/실습/.test(r) && /(늘|위주|많|중심|비중)/.test(r) && !/줄/.test(r)) { S.forEach(s => s.r = (s.r || 0) + 1); return '실습 시간의 비중을 늘렸습니다'; } if (/이론/.test(r) && /(늘|위주|많|중심|비중)/.test(r) && !/줄/.test(r)) { S.forEach(s => s.r = (s.r || 0) - 1); return '이론 시간의 비중을 늘렸습니다'; }
      if ((m = r.match(/^(.+?)\s*(?:을|를|은|는|에)?\s*(?:(\d{1,2})\s*(?:일|회|번|차시)|(하루|이틀|사흘|나흘|한\s*번|두\s*번|세\s*번))\s*(?:만|동안|치)?\s*(?:으로|로|간)?\s*(?:늘|줄|진행|편성|배정|잡아|해|하|만|$)/))) { const w = cutw(m[1]), d = m[2] ? +m[2] : NUM[m[3]] || NUM[m[3][0]], at = S.map((s, x) => x).filter(x => hit(S[x], w)); if (!at.length || !d || d > N - 1) return 0; const s0 = S[at[0]], p = at[0], base = s0.u ? s0.u.filter(x => nm(x.t).includes(nm(w))) : null; let rest = s0.u && base.length && base.length < s0.u.length ? s0.u.filter(x => !base.includes(x)) : null; at.slice().reverse().forEach(x => S.splice(x, 1)); const B = base?.length ? base : s0.u || [{ t: s0.title, c: `${s0.title} 개념`, p: `${s0.title} 실습` }]; const nw = s0.k === 'proj' ? Array.from({ length: d }, (_, j) => ({ u: [{ t: `미니 프로젝트${d > 1 ? ' ' + (j + 1) : ''}`, c: j ? '진행 점검과 막힌 부분 해결' : '주제 정하기와 설계', p: j && j === d - 1 ? '완성과 오류 수정' : '핵심 기능 구현' }], j: 0, k: 'proj', fix: 1 })) : Array.from({ length: d }, (_, j) => ({ u: B, j, k: 'u', fix: 1 })); S.splice(p, 0, ...(rest ? [{ u: rest, j: 0, k: 'u' }] : []), ...nw); S.length > N ? shrink() : grow(p); return `‘${w}’을(를) ${d}일로 맞췄습니다`; }
      if ((m = r.match(/^(.+?)\s*(?:을|를|은|는|의|에)?\s*(?:시간|비중|날|일수|수업)?\s*(?:을|를)?\s*(?:좀|조금|더)*\s*(?:늘려|늘리|더\s*많이|길게)/))) { const w = cutw(m[1]), at = S.map((s, x) => x).filter(x => hit(S[x], w)); if (!at.length) return 0; return one(`${w} ${at.length + 1}일로 늘려`); }
      if ((m = r.match(/^(.+?)\s*(?:을|를|은|는|의)?\s*(?:시간|비중|날|일수|수업)?\s*(?:을|를)?\s*(?:좀|조금)*\s*(?:줄여|줄이|짧게)/))) { const w = cutw(m[1]), at = S.map((s, x) => x).filter(x => hit(S[x], w)); if (at.length < 2) return 0; return one(`${w} ${at.length - 1}일로 줄여`); }
      if ((m = r.match(/^(.+?)\s*(?:을|를|은|는|도)?\s*(?:빼|삭제|제외|없애|지워|필요\s*없)/))) { const w = cutw(m[1]), at = S.map((s, x) => x).filter(x => hit(S[x], w)); if (!at.length) return 0; at.reverse().forEach(x => { const s = S[x], keep = s.u && s.u.length > 1 ? s.u.filter(y => !nm(y.t).includes(nm(w))) : []; keep.length ? S[x] = { ...s, u: keep } : S.splice(x, 1); }); grow(at.at(-1)); return `‘${w}’을(를) 뺐습니다`; }
      if ((m = r.match(/^(.+?)\s*(?:을|를)\s*(.+?)\s*(?:으로|로)\s*(?:바꿔|바꾸|변경|수정|교체|고쳐|대체)/))) { const a = cutw(m[1]), w = cutw(m[2]), at = S.map((s, x) => x).filter(x => hit(S[x], a)); if (!at.length || !w) return 0; at.forEach((x, j) => S[x] = { ...mk(w), j, k: S[x].k }); return `‘${a}’을(를) ‘${w}’(으)로 바꿨습니다`; }
      if ((m = r.match(/^(.+?)\s*(?:을|를|도|에\s*대한\s*내용도?)?\s*(?:추가|넣어|넣었으면|포함|다뤄|가르)/))) { const w = cutw(m[1]); if (!w || w.length > 40) return 0; let x = S.findIndex(s => s.k === 'proj' || s.k === 'end'); if (x < 0) x = S.length; S.splice(x, 0, mk(w)); shrink(); return `‘${w}’을(를) 넣었습니다`; }
      return 0;
    }
    String(req).replace(/((?:빼|없애|지우|삭제하|제외하|추가하|넣|바꾸|변경하|늘리|줄이)고)\s+/g, '$1\n').split(/\n|(?<=[줘요고])\s*[.,]\s+|\.\s+/).map(x => x.trim().replace(/^[-*·\d]+[.)]\s+/, '').replace(/[.]$/, '')).filter(Boolean).forEach(r => { const bak = S.map(s => ({ ...s, u: s.u && [...s.u] })); let x = 0; try { x = one(r); } catch (e) { console.warn(e); } if (x && S.length === N && S.every(Boolean)) done.push(x); else { S = bak; no.push(r); } });
    return { slots: S, done, no };
  }
  /** 이 강좌 다음에 올 과정의 단계와 이름 */
  const after = k => { const at = locate({ prev: k }), s = stage(at.tr, at.n, k.title, k.keys || []); return { n: at.n, name: s.name }; };
  return { after, draft, view, edit, base, locate, stepOf, NAME, track };
})();
