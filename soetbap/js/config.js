// 플레이 기록을 보낼 곳. key가 비어 있으면 아무것도 묻지 않고, 보내지도 않는다.
// key는 PostHog 프로젝트 토큰(phc_로 시작). 기록을 쓰기만 하는 공개용 값이라 웹에 올려도 된다. phx_로 시작하는 개인 키는 절대 넣지 않는다.
export const LOG = { key: '', host: 'https://eu.i.posthog.com', build: 10 };
