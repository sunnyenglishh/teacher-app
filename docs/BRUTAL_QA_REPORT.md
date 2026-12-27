# Brutal Offline QA Report (All 4 Teachers × 2 Languages × 256 Questions)

- **Generated:** 2026-12-27T09:47:40.069Z
- **Total Exhaustive Checks Executed:** **14472**
- **Passed:** **2481** (17%)
- **Failed:** **11991**

## Per-Teacher & Language Matrix
| Teacher | Lang | 3D GLB | Pass % | Passed / Total | Maya 2 Clips | Remaining Failures |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `meethi_madam` | `hi` | OK | **29%** | 527 / 1809 | 271 | 1282 (mq_1:voice_mismatch_expected_Ahana_got_hi-IN-SwaraNeural_pitch+6Hz_rate-4pct, hi_opt_f_eccbc87e4b:voice_mismatch_expected_Ahana_got_hi-IN-SwaraNeural, hi_opt_f_a87ff679a2:voice_mismatch_expected_Ahana_got_hi-IN-SwaraNeural, hi_opt_f_e4da3b7fbb:voice_mismatch_expected_Ahana_got_hi-IN-SwaraNeural) |
| `meethi_madam` | `en` | OK | **15%** | 272 / 1809 | 16 | 1537 (en_mq_1:voice_mismatch_expected_Ahana_got_en-IN-NeerjaNeural_+6Hz_-4%, en_mexp_1:voice_mismatch_expected_Ahana_got_en-IN-NeerjaNeural_+6Hz_-4%, en_opt_eccbc87e4b:voice_mismatch_expected_Ahana_got_en-IN-NeerjaNeural, en_opt_a87ff679a2:voice_mismatch_expected_Ahana_got_en-IN-NeerjaNeural) |
| `scientist` | `hi` | OK | **21%** | 375 / 1809 | 119 | 1434 (q_1:voice_mismatch_expected_Ritvik_got_untagged, exp_1:voice_mismatch_expected_Ritvik_got_untagged, count_3:voice_mismatch_expected_Ritvik_got_untagged, count_4:voice_mismatch_expected_Ritvik_got_untagged) |
| `scientist` | `en` | OK | **14%** | 262 / 1809 | 6 | 1547 (en_q_1:voice_mismatch_expected_Ritvik_got_en-IN-PrabhatNeural_+4Hz_+0%, en_exp_1:voice_mismatch_expected_Ritvik_got_en-IN-PrabhatNeural_+4Hz_+0%, en_opt_m_eccbc87e4b:voice_mismatch_expected_Ritvik_got_en-IN-PrabhatNeural, en_opt_m_a87ff679a2:voice_mismatch_expected_Ritvik_got_en-IN-PrabhatNeural) |
| `aryabhata` | `hi` | OK | **14%** | 260 / 1809 | 4 | 1549 (q_1:voice_mismatch_expected_Siddhant_got_untagged, exp_1:voice_mismatch_expected_Siddhant_got_untagged, count_3:voice_mismatch_expected_Siddhant_got_untagged, count_4:voice_mismatch_expected_Siddhant_got_untagged) |
| `aryabhata` | `en` | OK | **14%** | 262 / 1809 | 6 | 1547 (en_q_1:voice_mismatch_expected_Siddhant_got_en-IN-PrabhatNeural_+4Hz_+0%, en_exp_1:voice_mismatch_expected_Siddhant_got_en-IN-PrabhatNeural_+4Hz_+0%, en_opt_m_eccbc87e4b:voice_mismatch_expected_Siddhant_got_en-IN-PrabhatNeural, en_opt_m_a87ff679a2:voice_mismatch_expected_Siddhant_got_en-IN-PrabhatNeural) |
| `danda_sir` | `hi` | OK | **14%** | 261 / 1809 | 5 | 1548 (q_1:voice_mismatch_expected_Abhay_got_untagged, exp_1:voice_mismatch_expected_Abhay_got_untagged, count_3:voice_mismatch_expected_Abhay_got_untagged, count_4:voice_mismatch_expected_Abhay_got_untagged) |
| `danda_sir` | `en` | OK | **14%** | 262 / 1809 | 6 | 1547 (en_q_1:voice_mismatch_expected_Abhay_got_en-IN-PrabhatNeural_+4Hz_+0%, en_exp_1:voice_mismatch_expected_Abhay_got_en-IN-PrabhatNeural_+4Hz_+0%, en_opt_m_eccbc87e4b:voice_mismatch_expected_Abhay_got_en-IN-PrabhatNeural, en_opt_m_a87ff679a2:voice_mismatch_expected_Abhay_got_en-IN-PrabhatNeural) |

## Failure Breakdown
- `voice_mismatch_expected_Ahana_got_hi-IN-SwaraNeural_pitch+6Hz_rate-4pct`: **222**
- `voice_mismatch_expected_Ahana_got_hi-IN-SwaraNeural`: **1060**
- `voice_mismatch_expected_Ahana_got_en-IN-NeerjaNeural_+6Hz_-4%`: **445**
- `voice_mismatch_expected_Ahana_got_en-IN-NeerjaNeural`: **959**
- `voice_mismatch_expected_Ahana_got_en-IN-NeerjaNeural_+4Hz_-2%`: **133**
- `voice_mismatch_expected_Ritvik_got_untagged`: **1362**
- `voice_mismatch_expected_Ritvik_got_hi-IN-MadhurNeural`: **72**
- `voice_mismatch_expected_Ritvik_got_en-IN-PrabhatNeural_+4Hz_+0%`: **444**
- `voice_mismatch_expected_Ritvik_got_en-IN-PrabhatNeural`: **1092**
- `voice_mismatch_expected_Ritvik_got_en-IN-PrabhatNeural_+8Hz_+4%`: **1**
- `voice_mismatch_expected_Ritvik_got_en-IN-PrabhatNeural_+6Hz_+0%`: **10**
- `voice_mismatch_expected_Siddhant_got_untagged`: **1361**
- `voice_mismatch_expected_Siddhant_got_hi-IN-MadhurNeural`: **72**
- `voice_mismatch_expected_Siddhant_got_Ritvik`: **116**
- `voice_mismatch_expected_Siddhant_got_en-IN-PrabhatNeural_+4Hz_+0%`: **444**
- `voice_mismatch_expected_Siddhant_got_en-IN-PrabhatNeural`: **1092**
- `voice_mismatch_expected_Siddhant_got_en-IN-PrabhatNeural_-4Hz_-6%`: **1**
- `voice_mismatch_expected_Siddhant_got_en-IN-PrabhatNeural_+6Hz_+0%`: **10**
- `voice_mismatch_expected_Abhay_got_untagged`: **1360**
- `voice_mismatch_expected_Abhay_got_hi-IN-MadhurNeural`: **72**
- `voice_mismatch_expected_Abhay_got_Ritvik`: **116**
- `voice_mismatch_expected_Abhay_got_en-IN-PrabhatNeural_+4Hz_+0%`: **444**
- `voice_mismatch_expected_Abhay_got_en-IN-PrabhatNeural`: **1092**
- `voice_mismatch_expected_Abhay_got_en-IN-PrabhatNeural_-12Hz_-2%`: **1**
- `voice_mismatch_expected_Abhay_got_en-IN-PrabhatNeural_+6Hz_+0%`: **10**
