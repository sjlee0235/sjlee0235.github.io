# AAV 뇌질환 유전자치료제 — 1차 자료 조사

> 조사일 2026-11-28 · SJL-2026-02 · 작성: 자동 조사 초안, 이성진 검수 전
>
> **근거 등급 표기** (기존 사이트 체계를 확장)
> | 표기 | 뜻 |
> |---|---|
> | **C** | 사람 임상 실측 (clinical) |
> | **P** | 비임상 실측 — NHP·마우스·시험관 (preclinical) |
> | **P→C** | 비임상값에 보정을 적용해 임상으로 외삽한 값 (보정 근거 명시 필수) |
> | **T** | 이론·시뮬레이션 (기존 등급 1) |
>
> 아래 표의 모든 수치에는 등급을 붙였다. 등급 C가 없는 칸은 **사람에서 확인된 적 없음**을 뜻한다.

---

## 0. 한 줄 요약

사람에게 **정맥주사로 뇌까지 유전자를 넣은 임상 실적**은 아직 AAV9 계열뿐이고(척수성 근위축증 Zolgensma), BBB 통과를 위해 특별히 공학한 캡시드는 **전부 비임상 단계**다. 알츠하이머에서 AAV로 **사람 바이오마커를 실제로 움직인 유일한 사례는 LX1001(APOE2)** 하나다. 따라서 시뮬레이터의 기준점(anchor)은 이 둘로 잡아야 한다.

---

## 1. BBB 통과 AAV 캡시드

### 1-1. 비교표

| 캡시드 | 진입 수용체 | 최고 검증 종 | AAV9 대비 뇌 전달 | 사람 적용 전망 | 등급 |
|---|---|---|---|---|---|
| **AAV9** | AAVR(KIAA0319L) + 말단 갈락토스, GPR108 | **사람 (승인 의약품)** | 1× (기준) | 확정 | **C** |
| AAV-PHP.B / PHP.eB | **LY6A** (마우스 전용 GPI 결합 단백질) | 마우스 C57BL/6 | 마우스 40–50× / NHP ≈ 1× | **없음** | P |
| AAV.CAP-B10 / B22 | LRP6 계열 (추정) | 마모셋 | NHP에서 개선 | 불확실 | P |
| CAP-Mac | LRP6 | 유아 마카크 | NHP에서 개선 | 불확실 | P |
| 9P31 / 9P36 / hCA4-IV77 | **CA-IV** (영장류 보존) | 마모셋·마카크 | 개선 보고 | 중간 | P |
| BI-hTFR1 | **사람 TfR1** | hTFRC 녹인 마우스 | KI 마우스 40–50× | 이론상 높음 (아래 주의) | P |
| **VCAP-102** (Voyager, TRACER) | **ALPL** (마우스·돼지·사람·붉은털원숭이 보존) | 마모셋·마카크 | 마우스 ~40×, NHP 강함 | 현재 가장 높음 | P |
| AAV-DB3 | — | NHP | 20–400× 범위에 포함 | 불확실 | P |

### 1-2. 반드시 기억할 두 가지 함정

**(1) PHP.eB 교훈 — 종 특이 수용체 함정**
PHP.B/eB는 마우스에서 AAV9 대비 40–50배라는 압도적 수치를 냈지만, 그 통로인 **LY6A는 사람에게 없다.** 영장류에서는 AAV9과 다를 바 없는 수준으로 떨어졌다. 다른 마우스 계통에서조차 효과가 사라진다.
→ **시뮬레이터 설계 시사점:** "AAV9 대비 배수"를 그대로 쓰면 안 되고, **수용체의 종간 보존성**을 곱해주는 항이 반드시 필요하다.

**(2) BI-hTFR1 — 재현성 경고**
원 논문은 hTFRC 녹인 마우스에서 AAV9 대비 40–50배, 피질 뉴런 ~50% 형질도입에 2.5×10¹³ vg/kg이 필요하다고 보고했다. 그러나 2025년 독립 비교 프리프린트 두 건에서는 마우스 뇌 형질도입 효율이 낮게 나왔다. 설계상 사람 TfR1 전용이라 일반 마우스에서 안 되는 것은 당연하지만, **독립 재현 데이터가 아직 부족하다.**

### 1-3. 수용체별 종간 보존성 (보정 계수의 근거)

| 수용체 | 마우스 | NHP | 사람 | 사람 적용 시 보정 |
|---|---|---|---|---|
| LY6A | ○ | ✕ | **✕ (유전자 없음)** | ×0 → AAV9 수준으로 회귀 |
| CA-IV | ○ | ○ | ○ (영장류 보존) | 보존되나 발현량 차이 보정 필요 |
| ALPL | ○ | ○ | ○ (4종 보존 확인) | 현재 가장 안전한 외삽 |
| TfR1 | 종 특이 에피토프 | 부분 | ○ (설계 표적) | 마우스 데이터 외삽 불가 |
| AAVR / GPR108 | ○ | ○ | ○ | 모든 AAV 공통 필수 인자 |

---

## 2. 캡시드 단백질 구조

- **구성:** VP1 : VP2 : VP3 ≈ **1 : 1 : 10**, 총 60개 서브유닛, T=1 정이십면체 (등급 **C**, 구조생물학 확립)
- **VP3** — 껍데기 대부분을 이룸. 표면 수용체 결합과 항체 인식의 주무대
- **VP1u** (VP1 고유 N말단) — **PLA2 도메인 + 핵 국재 신호**. 평소엔 캡시드 내부에 숨어 있다가 엔도좀 산성화 때 바깥으로 나와 막을 뚫는다. **GPR108 의존성이 이 VP1u에 매핑된다**
- **AAVR(KIAA0319L)** — 세포 내로 들이는 필수 수용체. 면역글로불린 유사 **PKD 도메인**이 캡시드에 직접 결합. 크라이오-EM(2.8 Å)에서 **AAV2는 PKD2가 3-fold 스파이크 근처**에, **AAV5는 PKD1**에 결합
- **공학 삽입 위치** — 가변영역 **VR-VIII**(AAV9 기준 588/589 부근)이 7-mer 펩타이드 삽입 라이브러리의 표준 자리. PHP.B의 7-mer(TLAVPFK)도 여기에 들어간다 — ⚠️ **등급 T**: 이번 조사에서 1차 문헌 확인 못 함, 인용 전 재확인 필요
- **AAP / MAAP** — 조립 보조 단백질. 생산 수율에 관여하며 치료 효과와는 직접 무관 (제조원가 쪽 변수로는 의미 있음)

---

## 3. 알츠하이머 표적 유전자

### 3-1. 임상 진입 프로그램

| 표적 | 전략·경로 | 최고 단계 | 핵심 결과 | 등급 |
|---|---|---|---|---|
| **APOE2 (LX1001)** | AAVrh.10-APOE2, **뇌척수강 내** | **Phase 1/2, n=15** (NCT03634007) | CSF APOE2 **용량의존·지속 발현**; CSF t-tau·p-tau181·p-tau217·p-tau231 **2/3 이상 참가자에서 감소**; tau PET SUVR **6명 중 5명 6개월째 감소**; Aβ42/40 및 아밀로이드 PET **안정화**; **ARIA 없음**. 인지 개선은 **미입증** | **C** |
| NGF (CERE-110 / AAV2-NGF) | AAV2, 뇌 정위 주입 | **Phase 2 완료, n=49** | **24개월 인지 이득 없음**. 주입의 **80% 이상이 표적을 빗나감** | **C** |
| BDNF (AAV2-BDNF) | AAV2, 내후각피질 정위 주입 | Phase 1 진행 중 (n=12 예정, 1차 완료 2028) | 6개월 이상 경과 3명에서 **치료 부위 FDG-PET 대사 증가**, 안전 | **C** (초기) |

### 3-2. 전임상·비AAV 비교군

| 표적 | 전략 | 단계 | 비고 | 등급 |
|---|---|---|---|---|
| MAPT (타우) | **VY1706** = BBB 통과 캡시드 + vectorized RNAi | 전임상 | 우리 설계와 가장 가까운 구조 | P |
| MAPT | ARO-MAPT (Phase 2), ALN-5288 (Phase 1), LY3954068 (Phase 1) | 임상 | **AAV 아님** (RNAi·ASO, 척수강내 반복투여) — 효능 비교 기준선으로 유용 | C |
| APOE4 | AAV 전달 **프라임 에디팅** | 전임상 (2026 논문) | 한 번에 근본 교정, 임상 사례 없음 | P |
| TREM2 | AL002 (**항체**, 유전자치료 아님) | Phase 2 | **ARIA 증가, 특히 APOE4 동형접합에서** → 병용 설계 시 위험 신호 | C |

### 3-3. 결론

### 3-4. LX1001 — 효과 크기 (2026-11-28 추가 조사)

전달 축 설계 당시 비어 있던 "몇 % 감소했는가"를 찾았다. **단 하나의 출처에만 있다.**

| 지표 | 크기 | 조건 | 등급 |
|---|---|---|---|
| CSF 총 타우 | **4 % – 22 % 감소** | 12개월, **최저 용량군 n=3**, 통계적 유의성 없음 | **C** (n=3) |
| CSF 인산화 타우 | **9 % – 16 % 감소** | 동일. **아형(181 등) 미명시** | **C** (n=3) |
| CSF Aβ42 | 24 %, 33 % 감소 | 12개월, 3명 중 2명. Aβ42/40 비가 아니라 **Aβ42 단독** | **C** (n=2) |

출처: [Alzforum, CTAD 2022 학회 보도](https://www.alzforum.org/news/conference-coverage/small-trial-gene-therapy-spurs-apoe2-production) (2022-12-14).

**이 수치를 쓸 때 반드시 함께 적어야 할 것**

1. **n=3이고 통계적으로 유의하지 않다.** 보도 자체가 그렇게 밝히고 있다.
2. **최저 용량군이다.** 전달이 가장 약한 조건에서 나온 값이므로 상한이 아니라 하한에 가깝다.
3. 그 뒤 CTAD 2024에서 보고된 더 큰 코호트 결과는 **전부 "몇 명에서 감소"라는 사람 수뿐이고 크기가 없다.** CSF t-tau·p-tau181이 13명 중 9명, 타우 PET 전반 섭취가 평가된 6명 중 5명 감소.
4. 2025-12 학회 초록(Alzheimers Dement 21(Suppl 5):e101538)도 방향만 적고 크기가 없다. **1차 논문이 아직 없다.**

### 3-5. 코호트별 용량 — 출처 간 단위 충돌 ⚠️

| 코호트 | 용량 | n | 추적 |
|---|---|---|---|
| C1 | 1.4×10¹⁰ gc/mL | 5 | 12개월 |
| C2 | 4.4×10¹⁰ gc/mL | 4 | 12개월 |
| C3 | 1.4×10¹¹ gc/mL | 3 | 12개월 |
| C4 | 1.4×10¹⁴ gc (총량, 고정) | 3 | 6개월 |

출처: [NeurologyLive, CTAD 2024 보도](https://www.neurologylive.com/view/alzheimer-gene-therapy-lx1001-demonstrates-dose-dependent-increase-apoe2-expression) (2024-10-31).

⚠️ **C1–C3은 농도(gc/mL), C4는 총량(gc)으로 단위가 다르다.** 게다가 Alzforum은 최저 용량을 "10¹² vector genomes 총량", 중간 용량을 "3×10¹²"으로 적고, Alzforum의 다른 페이지는 전체 범위를 "5.7×10¹² – 5.7×10¹³ gene copies"에 4번째 용량 "1.4×10¹⁴"으로 적는다. **세 기술이 서로 맞지 않는다.** 용량–효과 관계를 세우려면 1차 자료에서 단위를 확정해야 한다.

### 3-6. 안전성 (전체 15명)

- 중화항체 관련 ARIA **없음**
- 일과성 CSF 백혈구 증가(>5 cells/µL) **15명 중 12명**
- 중대 이상반응 **1건** — 지속성 경도 난청, 약물 관련으로 판정

---

## 3-7. 결론

알츠하이머에서 **AAV 유전자치료가 사람의 질병 바이오마커를 실제로 움직인 사례는 LX1001 하나뿐**이다. 따라서:

- 시뮬레이터의 **효능 기준점 = LX1001의 CSF tau 감소폭**
- 시뮬레이터의 **실패 사례 보정 = CERE-110** (전달이 안 되면 아무 일도 안 일어난다 — 80% 표적 실패가 음성 결과를 설명)
- CERE-110의 교훈이 특히 중요하다: **"좋은 유전자"보다 "실제로 도달했는가"가 결과를 가른다.** 이게 BBB 통과 캡시드를 쓰는 이유 전체다.

---

## 4. 전달량 기준값 (임상 우선)

| 항목 | 값 | 출처·조건 | 등급 |
|---|---|---|---|
| Zolgensma 승인 용량 | **1.1×10¹⁴ vg/kg** (AAV9, 정맥) | 허가사항 | **C** |
| 사람 부검 — 말초조직 | **1.49–2.65 vg/diploid genome** | onasemnogene 정맥, 영아 2명 | **C** |
| 사람 부검 — 운동신경세포 | 환자1 **1.5–2.7 vg/DG**, 환자2 **1 vg/DG** | 동일 | **C** |
| NHP 척수강내 AAV9 | 뇌 **1–4 vg/DG** (≥5.8×10¹³ vg) | NHP | P |
| NHP 뇌 평균 | ~2.5×10⁴ vg/µg (≈ **0.16 vg/DG**) | NHP, 저용량 구간 | P |
| NHP ICM 2×10¹³ vg/brain | 심부(미상핵·창백핵·흑질·피각·시상) ~1×10⁴ vg/µg DNA = **세포당 1 copy 미만** | NHP | P |

⚠️ 사람 부검 수치는 **말초조직과 운동신경세포** 값이며, **뇌 실질 수치가 아니다.** 1차 논문 원문 확인 필요.

---

## 5. 비임상 → 임상 보정 근거 (가장 중요한 절)

### 5-1. 용량 스케일링

| 방식 | 계수 | 근거 | 적용 경로 |
|---|---|---|---|
| **CSF 부피 기준** | NHP ~12–13 mL → 사람 ~140 mL = **×10–13** | GAN 척수강내 AAV9 프로그램(×10), AXO-AAV-GM2 프로토콜(×11.5–13.1) | 척수강내·ICM |
| **뇌 질량 기준** | NHP 뇌 ~74 g → 사람 ~1,350 g = **×18** | FDA가 compartment-volume scaling 선호, 뇌 질량을 실용 대리지표로 사용. Pfizer 계열 특허: ICM 2.0×10¹¹ vg/g brain | 조직 형질도입이 지표일 때 |
| 체중(mg/kg) 기준 | — | **CSF 투여에는 부적절** (기계론적 모델에서 명시적으로 반대) | 정맥 전신 투여에만 |

> **선택 규칙:** CSF 노출이 효과를 좌우하면 **CSF 부피**, 조직 형질도입이 좌우하면 **뇌 질량**으로 정규화한다. 두 문헌의 사람 CSF 기준값(140 mL vs. 프로토콜 추정치)이 서로 달라, **어느 기준값을 썼는지 반드시 함께 표기해야 한다.**

### 5-2. 보정 계수 (시뮬레이터에 넣을 항)

| 보정 항 | 계수 | 근거 |
|---|---|---|
| 수용체 종간 보존 | LY6A 계열 **×0**, ALPL·CA-IV **×1 (발현량 보정 별도)** | 1-3절 |
| 투여 부피 상한 | **CSF 부피의 10% 이하** | 임상 프로토콜 관행 |
| 연령 보정 | 뇌·CSF 부피는 **3세까지 변동** → 연령별 정상값 필요 | CSF 생체분포 리뷰 |
| 기존 중화항체 | 혈청유병률 **30–60%**; NAb 보유 시 5×10¹¹ vg/kg 저용량에서 간 전달 **완전/부분 차단** | 메타분석 |

### 5-3. 보정의 한계 (사이트에 반드시 명시)

위 계수들은 **합의된 가이드라인이 아니라 개별 프로그램·특허에서 쓴 값**이다. 같은 질문에 대해 ×10과 ×13과 ×18이 모두 "근거 있는" 값으로 쓰이고 있다. 시뮬레이터는 **단일 값이 아니라 범위(불확실성 띠)로 출력해야 한다.**

---

## 6. 안전 한계 — 시뮬레이터의 제약조건

| 독성 | 역치·빈도 | 등급 |
|---|---|---|
| 중증 간독성 | **> 5×10¹³ vg 전신 투여**에서만 보고 | **C** |
| 간독성 빈도 | Zolgensma 1.1×10¹⁴ vg/kg에서 **약 1/3이 1건 이상 경험** | **C** |
| DRG 독성 (임상 증상) | 보고 **1건** — ALS 환자, 척수강내 **4.2×10¹⁴ vg**. 나머지는 부검 우연 발견 | **C** (n=1) |
| DRG 독성 기전 | 비발현 rAAV9에서는 관찰 안 됨 → **전이유전자 발현이 유발 요인** | P |
| NHP 급성 간손상 | 고용량 AAV9·PHP.B 전신 투여 **3–4일 후** 간효소 급상승·혈소판감소·급성 출혈 | P |
| 전신 투여 주요 SAE | 간독성 + 혈전성 미세혈관병증 / CNS 투여: 신경독성 (255개 임상 메타분석) | **C** |

→ **시뮬레이터는 "효율 최대"가 아니라 "안전창 안에서의 효율 최대"를 풀어야 한다.** 간독성 역치 5×10¹³ vg와 DRG 역치 4.2×10¹⁴ vg가 상한을 만든다.

---

## 7. 다음 조사가 필요한 공백

1. **사람 뇌 실질**의 vg/DG 값 — 현재 말초·운동신경세포 값만 확보
2. VR-VIII 588 삽입 위치의 1차 문헌 확인
3. **LX1001 용량 단위 확정** — C1–C3(gc/mL)과 C4(총 gc), Alzforum의 총량 표기가 서로 맞지 않음. 용량–효과 곡선을 세우려면 선결 과제
4. **LX1001 고용량 코호트의 효과 크기** — 현재 크기가 있는 것은 최저 용량군 n=3뿐이고, C3·C4는 사람 수만 보고됨
5. LX1001 1차 논문 (현재 학회 초록·보도자료 수준)
4. VCAP-102의 임상 진입 여부 및 1상 용량
5. 알츠하이머 외 뇌질환(파킨슨·헌팅턴 등) — 2차 확장 시

---

## 출처

**BBB 통과 캡시드**
- [Comparative study of BBB-crossing AAV capsids for CNS delivery efficiency (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC13786663/)
- [CNS targeted AAV gene therapies: recent advances and clinical insights (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC13811291)
- [VCAP-102 achieves exceptional BBB penetration in marmosets (bioRxiv)](https://www.biorxiv.org/content/10.64898/2025.12.06.692617.full.pdf)
- [Highly conserved brain vascular receptor ALPL mediates transport across the BBB (bioRxiv)](https://www.biorxiv.org/content/10.1101/2024.03.12.584703.full.pdf)
- [An AAV capsid reprogrammed to bind human transferrin receptor (ResearchGate)](https://www.researchgate.net/publication/380635912_An_AAV_capsid_reprogrammed_to_bind_human_transferrin_receptor_mediates_brain-wide_gene_delivery)
- [Primate-conserved carbonic anhydrase IV and murine-restricted LY6C1 (Science Advances)](https://www.science.org/doi/10.1126/sciadv.adg6618)
- [LY6A, a novel cellular receptor for AAV-PHP.B capsids (PLOS ONE)](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0225206)
- [CNS transduction benefits of AAV-PHP.eB over AAV9 depend on route and mouse strain (Mol Ther MCD)](https://www.cell.com/molecular-therapy-family/advances/fulltext/S2329-0501(20)30215-1)

**캡시드 구조**
- [AAV cell entry: structural insights (Trends in Microbiology)](https://www.cell.com/trends/microbiology/pdf/S0966-842X(21)00216-X.pdf)
- [AAV gene delivery: dissecting molecular interactions upon cell entry (Viruses)](https://www.mdpi.com/1999-4915/13/7/1336)
- [The amazing AAV capsids: into the structure-verse (Mol Ther MCD)](https://www.cell.com/molecular-therapy-family/advances/fulltext/S2329-0501(25)00224-4)

**알츠하이머 유전자치료**
- [Topline results from Phase 1/2 LX1001 in APOE4/4 homozygotes (PMC)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12739747/)
- [LX1001 — Alzforum](https://www.alzforum.org/therapeutics/lx1001)
- [AAV2-NGF for Alzheimer disease: randomized clinical trial (JAMA Neurology)](https://jamanetwork.com/journals/jamaneurology/fullarticle/2675302)
- [A Phase I clinical trial of AAV2-BDNF gene therapy for Alzheimer's disease (PMC)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12740129/)
- [AAV-mediated gene therapy for Alzheimer's disease: mechanisms and translational challenges (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC13621402/)
- [Gene therapy and RNA-directed medicines in Alzheimer's disease (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC13781973)
- [Alzheimer's disease drug development pipeline: 2026 (Alz & Dementia TRCI)](https://alz-journals.onlinelibrary.wiley.com/doi/10.1002/trc2.70251)
- [TREM2-directed therapy in Alzheimer's disease (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC13620915/)

**용량·생체분포·보정**
- [Development of intrathecal AAV9 gene therapy for giant axonal neuropathy (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC5948230/)
- [AXO-AAV-GM2 dose-escalation protocol (ClinicalTrials.gov)](https://cdn.clinicaltrials.gov/large-docs/35/NCT04669535/Prot_SAP_000.pdf)
- [Biodistribution of AAV gene therapy following CSF-directed administration (ResearchGate)](https://www.researchgate.net/publication/366927927_Biodistribution_of_adeno-associated_virus_gene_therapy_following_CSF-directed_administration)
- [Biodistribution of onasemnogene abeparvovec DNA, mRNA and SMN protein in human tissue (ResearchGate)](https://www.researchgate.net/publication/355057910_Biodistribution_of_onasemnogene_abeparvovec_DNA_mRNA_and_SMN_protein_in_human_tissue)
- [Biodistribution of AAV1, AAV5, AAV9, AAVDJ after ICM delivery in NHP (ScienceDirect)](https://www.sciencedirect.com/science/article/pii/S2329050125001883)

**안전성**
- [rAAV immunogenicity, toxicity, and durability in 255 clinical trials: a meta-analysis (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC9647052/)
- [Addressing high dose AAV toxicity (Expert Opin Biol Ther)](https://www.tandfonline.com/doi/full/10.1080/14712598.2022.2060737)
- [AAV as a delivery vector for gene therapy of human diseases (Sig Transduct Target Ther)](https://www.nature.com/articles/s41392-024-01780-w)
