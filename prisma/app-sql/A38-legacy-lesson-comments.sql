-- A38: old WordPress lesson comments and lesson notes → Laambad (lesson_comments, lesson_notes).
-- Source: the restored WordPress backup — 1814 approved lesson comments (empty ones left out) and
-- 572 lesson notes. Spam, unapproved and blog-post comments are not taken.
-- Lessons and people are found by their WordPress id (lessons.legacy_wp_id, users.legacy_wp_id).
-- Each row has a fixed id (UUID v5 of the WordPress comment id): running this file again adds nothing.
-- Nothing is changed or deleted; rows are only added. Run with psql -v ON_ERROR_STOP=1.
BEGIN;

CREATE TEMP TABLE a38_comments (id uuid, parent_id uuid, wp_lesson bigint, wp_user bigint, body text, at timestamptz) ON COMMIT DROP;
INSERT INTO a38_comments VALUES
('c554fde9-03d0-5627-b4ff-3616f11ed8f9'::uuid, NULL::uuid, 3484, 6637, 'documentigii sidaan ula soo degaa', '2024-07-09T14:56:10Z'::timestamptz),
('166e77df-6878-5101-880a-3e7301b852ca'::uuid, NULL::uuid, 3484, 9492, 'Mahdsnd ustaad', '2025-07-13T08:51:16Z'::timestamptz),
('3e2ff01a-6c6a-5f21-930c-94d7802e3611'::uuid, NULL::uuid, 3484, 10225, 'Good', '2025-07-13T09:48:45Z'::timestamptz),
('a47f1bb4-d3fd-565c-b71f-a79003b545ff'::uuid, NULL::uuid, 3484, 10205, 'Thanks', '2025-07-13T14:34:21Z'::timestamptz),
('55de7500-ef1d-509c-bacc-350d91dcf6bc'::uuid, NULL::uuid, 3484, 11161, 'Thanks...ustaad', '2025-10-12T16:55:25Z'::timestamptz),
('9d3a3372-f5ac-55d5-ad9f-2ddbdcd3bb11'::uuid, NULL::uuid, 3484, 6481, 'wa mahad santahay ustad cashirka siwanagsan ayan ufahmay', '2025-10-15T15:47:56Z'::timestamptz),
('d57ac373-2e2e-5f6d-a6cb-c935b02f7678'::uuid, NULL::uuid, 3484, 11536, 'well understand this section what research is?', '2026-01-14T06:27:12Z'::timestamptz),
('a8ddf4f8-9f0d-5b31-9360-cce6c02e2543'::uuid, NULL::uuid, 3485, 2361, 'mahadsanid ustaad', '2022-12-01T20:29:34Z'::timestamptz),
('1bb553c5-f863-51c0-a397-6de287102455'::uuid, NULL::uuid, 3485, 6209, 'Wcs', '2024-02-12T21:22:38Z'::timestamptz),
('787dc2ae-17a0-53bc-8636-af273d11a548'::uuid, NULL::uuid, 3485, 6240, 'Waxan wax shaqenaya maaha', '2024-03-13T11:28:27Z'::timestamptz),
('a1912ebb-f40f-5ad5-80ef-fcca44404b5d'::uuid, NULL::uuid, 3485, 4561, 'Walal wu shaqaynayaa ee Browserka ayaa Private ah', '2024-03-13T11:57:03Z'::timestamptz),
('5e37de4f-7400-5e19-9df0-2e6b727f9185'::uuid, NULL::uuid, 3485, 4561, 'Ee browser kale isticml oo midka isticmaaleyso ahayn ama inala so waa lagu cawimaaa', '2024-03-13T11:57:55Z'::timestamptz),
('407cab3f-ccfb-55bf-9860-408398d9255c'::uuid, NULL::uuid, 3485, 6344, 'Complete', '2024-04-16T06:28:56Z'::timestamptz),
('4583a057-10c8-5e71-9ded-36bf5e22c6e9'::uuid, NULL::uuid, 3485, 7045, 'Thanks,Teacher', '2024-09-10T08:43:19Z'::timestamptz),
('a0a2b1c5-e992-554d-a27a-9b72f20a3ec9'::uuid, NULL::uuid, 3485, 8764, 'Waa cashar iyo soo jedin aad uqima badan.', '2025-01-11T16:31:35Z'::timestamptz),
('3e950cef-0d03-5818-9b95-99e22fbaf433'::uuid, NULL::uuid, 3485, 9789, 'Thanks', '2025-06-02T06:55:22Z'::timestamptz),
('c1f060cf-8d25-5803-98f6-bd2dcda466b0'::uuid, NULL::uuid, 3485, 10225, 'Goood', '2025-07-13T09:24:27Z'::timestamptz),
('d0075788-a51e-5027-873f-74769ed62080'::uuid, NULL::uuid, 3485, 10205, 'Well understood', '2025-07-13T09:32:17Z'::timestamptz),
('2ba46ac9-777b-5c70-a9e4-1c31eee54294'::uuid, NULL::uuid, 3485, 9490, 'thanks well understand', '2025-10-12T16:35:51Z'::timestamptz),
('3466a2e7-a4d0-53c2-b4b3-f3733a7faed0'::uuid, NULL::uuid, 3485, 11175, 'M.a ustaad thanks', '2025-10-15T01:02:35Z'::timestamptz),
('565be420-968a-53a1-9a93-32e970120c47'::uuid, NULL::uuid, 3486, 4682, 'Thanks', '2023-01-09T20:45:57Z'::timestamptz),
('1b2f10bc-adae-5956-9a4d-074629cd5760'::uuid, NULL::uuid, 3486, 6168, 'waxaan waayey meeesha laga soo dajiyo sources course', '2024-02-06T18:54:06Z'::timestamptz),
('a2044560-1b8d-55ad-8054-a11468edfa06'::uuid, '1b2f10bc-adae-5956-9a4d-074629cd5760'::uuid, 3486, 3, 'kaliya waxaad u baahantahay inaad tagto my Course then course-ka kuuu rukuman aad ku dhufato then course information qeybta resoursece-ka aad tagto then waad heli dontaa ama la xariir 610887755 ama aniga iso wac 615974098', '2024-02-07T13:03:29Z'::timestamptz),
('3a0d111a-08ec-5fb1-a9fd-094a9b373997'::uuid, NULL::uuid, 3486, 6166, 'Ustaad lesson markaan dhamaysto kan kuxiga uma gudbi karo xagay ciladu ka jirtaa', '2024-03-19T03:57:19Z'::timestamptz),
('1cf59323-9321-5505-a194-d850ff744c45'::uuid, NULL::uuid, 3486, 6419, 'thank you ustaad', '2024-05-21T12:43:48Z'::timestamptz),
('054d5f4f-8f08-5fba-b9c5-486f65b6b319'::uuid, NULL::uuid, 3486, 8764, 'ManshaAllah! E-learning is better than class learning for multiple purpose thanks ustad C/Nuur', '2025-01-12T12:55:16Z'::timestamptz),
('39091d81-fdc4-5ec6-b074-07266713a80b'::uuid, NULL::uuid, 3486, 9789, 'thanks eng', '2025-06-03T07:27:38Z'::timestamptz),
('e211dd3a-d471-5a06-90b9-9ed3b54332dc'::uuid, NULL::uuid, 3486, 10225, 'Good', '2025-07-13T15:23:21Z'::timestamptz),
('c1bea40f-b791-59e0-a6ea-5204d8f792b0'::uuid, NULL::uuid, 3486, 10205, 'Well understood', '2025-07-13T20:34:11Z'::timestamptz),
('3c0f188d-7769-5bec-88ff-ea8c61eab5f6'::uuid, NULL::uuid, 3486, 4561, 'waaaw waan ka hely, si qurux badan u sharaxday thanks', '2025-10-13T17:26:25Z'::timestamptz),
('50e3736e-8e81-572c-aad5-2170cebb5c50'::uuid, NULL::uuid, 3486, 11158, 'Amazing and well explained, thanks', '2025-10-14T06:17:23Z'::timestamptz),
('23efa897-f43c-50f7-b38f-bf7adb550414'::uuid, NULL::uuid, 3487, 2023, 'What diffencsQualtative and quantativ  e?', '2022-08-02T04:16:59Z'::timestamptz),
('f4111cc8-554f-5ca8-a84f-cd073c8f3a9a'::uuid, '23efa897-f43c-50f7-b38f-bf7adb550414'::uuid, 3487, 2023, 'What is diffencs qualitative andquantive?', '2022-08-02T04:18:05Z'::timestamptz),
('105c5051-3205-5faa-85a2-d40a5196b2c9'::uuid, '23efa897-f43c-50f7-b38f-bf7adb550414'::uuid, 3487, 5001, 'Quantitative waa lambaro tusaale ahaan in la baaro tirada ragga iyo kuwa dumarka ee ka shaqeysa suuqa kaluunka.
Qualitative waa in la baaro dabeecadaha kala duwan ee dadka sida aaminitaanka, dareenka iyo hab-dhaqanka bulsho', '2023-04-06T11:18:24Z'::timestamptz),
('98a15d4f-9911-564b-889b-6f297fc69779'::uuid, NULL::uuid, 3487, 5152, 'Ustaad qofka researcher ka ahi ma waxa u ku qasban yahay inu hal type qato mise wuxu qadan kara laba type oo isku dhafan', '2023-04-07T14:42:47Z'::timestamptz),
('547f563b-ee0f-5cb3-9639-46751aafdafd'::uuid, NULL::uuid, 3487, 6358, 'Ustaad Quantitative iyo qualitative xooga sharaxad koobaan isaar.', '2024-05-01T21:23:14Z'::timestamptz),
('4cac73f4-ee9f-59fb-a2a2-5b044e1f4da1'::uuid, '547f563b-ee0f-5cb3-9639-46751aafdafd'::uuid, 3487, 1, 'Qualitative-ka waa marki aad baritankaaga ku salayneyso ama adegsanayso open Ended questions si aaad u hesho xog faaahfaahsan. Waxaa badanaa la isticmalaa marki aaney xog badan laga ahyn arinta la barayo ama aaney horey loo barin.
Waxa sido kale la adegsadaa marki aad Doneyso fekrado furan wax ku salayso.


Quantitative Waa marki cilmi baristaada u adegsanayso su aalo xiran iyo xisaabaad jaan goan.', '2024-05-03T08:55:52Z'::timestamptz),
('c1e6998d-5ac6-55f7-9ac4-db665e4d57fe'::uuid, NULL::uuid, 3487, 6243, 'Asc teacher salaan iyo mahad celin ka dib waxaan rabay in hadday suura gal tahay study case iyo survy farqiga u dhaxeeya mahadsanid', '2024-06-26T10:50:47Z'::timestamptz),
('8a2378a1-1fb9-5997-b72d-00be7ea75f62'::uuid, NULL::uuid, 3487, 6564, 'Pure research example ma aadan sharxin waxa ku qoran shirkadda Apple maxay hoos ugu dhacday Marka problem tagan somahan oo u baahan in la ogaado waxa keenay in ay Apple hoos u dhacdo.

Ustaad wax badan kaa faaidey thanks balse meeshaas Yara fahmi la ahay.', '2024-06-30T07:05:49Z'::timestamptz),
('432b195b-16a7-5e2e-923c-27e0c87ef3dd'::uuid, '8a2378a1-1fb9-5997-b72d-00be7ea75f62'::uuid, 3487, 1, 'ustaad shirkada apple maahan ee waa miraha tufaaxa ama dhaman miraha sababta ay marka bisladaan hoos ugu so dhacaan>???


mana ahan problrm cid goniya heysto ee waa baritaan natiijadiiso noqoneyso Cilmi iyo aqooon dhib tagan oo dad gooniya heystana maahan 


midaas ayaaana Pure research ka dhigeysa', '2024-06-30T17:19:49Z'::timestamptz),
('fd4a33e4-11b5-55db-b684-f5daad97c23b'::uuid, NULL::uuid, 3487, 8573, 'I have seen somewhere that there are also other parts of research not mentioned in this episode, such as longitudinal, cross-sectional, action, and historical research. We would love to get more explanation on that if possible. Thank you, Ustaad!', '2025-01-15T12:26:58Z'::timestamptz),
('2cacd5f9-ec12-57b4-b22c-9259ddff6c38'::uuid, NULL::uuid, 3487, 10225, 'Good', '2025-07-14T14:41:53Z'::timestamptz),
('baad67d2-adf8-560b-87d3-b8c9737130ca'::uuid, NULL::uuid, 3487, 10205, 'Ok', '2025-07-17T11:24:51Z'::timestamptz),
('f2f20ecb-02d3-593d-bd00-daa3ab51744e'::uuid, 'fd4a33e4-11b5-55db-b684-f5daad97c23b'::uuid, 3487, 11158, 'Mashllh. Well done.', '2025-10-14T06:35:39Z'::timestamptz),
('847eb19e-3f40-54cd-9367-2407695fa5a4'::uuid, NULL::uuid, 3487, 11175, 'Mhdsanid ustad', '2025-10-16T16:42:58Z'::timestamptz),
('3a42d5d7-0cb9-55e9-af0d-43820cc769b9'::uuid, NULL::uuid, 3489, 6419, 'faham aad u sareeya ayaad u sharaxaysaa ustaad, thankz', '2024-05-22T07:38:47Z'::timestamptz),
('25db2770-0aca-53a8-94d8-b6a3521fb5fd'::uuid, '3a42d5d7-0cb9-55e9-af0d-43820cc769b9'::uuid, 3489, 1, 'Mahadsanid', '2024-05-22T18:43:29Z'::timestamptz),
('695a2c27-3c25-5cf1-87e1-6527a360a8ba'::uuid, NULL::uuid, 3489, 11175, 'Shukran ustaad', '2025-10-17T14:20:22Z'::timestamptz),
('676af88a-bc6f-592a-9bb4-44437fee9660'::uuid, NULL::uuid, 3489, 11159, 'Lagama caajisayo, daawashada muuqaalka. aad beey iixiisa galinayaan, habka loo diyaariye casharada.', '2025-10-20T04:22:39Z'::timestamptz),
('27c4d708-8260-5021-9512-6bf351eeea94'::uuid, NULL::uuid, 3489, 11542, 'aad iyo aad baa ufahmay meel badan murdi igaga jiray oo ah research process  phases iyo steps . Good comprehensive', '2026-01-13T19:19:53Z'::timestamptz),
('625d12f1-dbd3-50b0-8612-1e9094fb740b'::uuid, NULL::uuid, 3491, 2023, 'What i means parameter', '2022-08-02T04:53:40Z'::timestamptz),
('95bfab46-c3a6-5a8d-ac6d-018f09abfdfc'::uuid, '625d12f1-dbd3-50b0-8612-1e9094fb740b'::uuid, 3491, 3, 'Ustaad parameterka waa dimentionska ama varibleka inta variable ee hoos imaaneyso ee markaa adigu baaraysid qaasatan', '2022-08-05T10:02:12Z'::timestamptz),
('f0591e17-c204-5442-996d-f606ccd8eb94'::uuid, NULL::uuid, 3491, 5001, 'Ustaad parameters-ka see loo sameystaa?', '2023-04-06T18:14:20Z'::timestamptz),
('1a430363-2f62-5c03-932d-00c48dbe3575'::uuid, NULL::uuid, 3491, 6358, 'Ustd conceptual framework ma in la kala jajabiyo IV ama DV mise waa arin kale', '2024-05-02T15:10:37Z'::timestamptz),
('858008e9-312e-550d-aea3-c612c99817ea'::uuid, NULL::uuid, 3491, 10205, 'Well understood', '2025-07-24T08:38:38Z'::timestamptz),
('d0c331e3-6290-5a7f-bb5b-261ac42a5d61'::uuid, NULL::uuid, 3491, 11158, 'very important information.
Well done, teacher. Thanks.', '2025-10-14T07:24:23Z'::timestamptz),
('58f63f46-b91a-5233-9c38-3c0ffeb231cb'::uuid, NULL::uuid, 3492, 5001, 'Ustaad methodologies-ka la isticmaalo qaar aan lisla isticmaali karin miyaa jiro tusaale ahaa correlational iyo qualitative?', '2023-04-06T18:24:36Z'::timestamptz),
('54ab8ded-3b1a-5afa-be3e-521c781cca38'::uuid, NULL::uuid, 3492, 6358, 'Ustad formulating resalearch proplem ma Topic kaliya mise waa chapter one oo dhan', '2024-05-02T17:02:30Z'::timestamptz),
('039a2b90-5bb1-5bd7-a529-414028536afa'::uuid, '54ab8ded-3b1a-5afa-be3e-521c781cca38'::uuid, 3492, 1, 'Dhamaan Waxyabaha Problem ama Topic inaad dhisto markaa rabto ku gadanan ayaaa so galayo sida: Literature review, Variables, Hypothesisis, objectives, etc', '2024-05-03T09:03:46Z'::timestamptz),
('c5f1aa46-4cfe-5112-b905-e7a38bd7099f'::uuid, '54ab8ded-3b1a-5afa-be3e-521c781cca38'::uuid, 3492, 6358, 'Ustad objectives ma waxaa ual jeeda ciwaanka iyo qaybaha ciwaanka ?
Mise waxa ula jeeda descriptive,correlation,exploratory and e.tc', '2024-05-04T18:04:15Z'::timestamptz),
('45217452-0d2b-5090-bfef-a441c23fe572'::uuid, NULL::uuid, 3492, 10205, 'Good', '2025-07-24T08:54:36Z'::timestamptz),
('f1aa6d22-2893-5a9c-8fe0-4a3ae14512e9'::uuid, NULL::uuid, 3492, 11158, 'Wonderfull.
Thanks teacher.', '2025-10-14T07:33:01Z'::timestamptz),
('e00e9b2f-94ed-5d0b-9a11-f51173a5303c'::uuid, NULL::uuid, 3493, 5001, 'Mahadsanid Ustaad si fiican ayaan u fahmay qeybtaan', '2023-04-06T18:32:40Z'::timestamptz),
('5871e905-2511-5c8c-a3c4-91833e750104'::uuid, NULL::uuid, 3493, 6358, 'Ustad people waa dadki la wareysanayay ,problem waa dhibatdi la baarayay, ee program iyo phenomenon isharax', '2024-05-04T18:57:27Z'::timestamptz),
('a5310ec9-4323-598e-b711-587a8c3cf363'::uuid, '5871e905-2511-5c8c-a3c4-91833e750104'::uuid, 3493, 1, 'Mararka qaar ayaaa problem la bareyn oo Kaliya Event ama object test aaney dhib jiro ahayn ama cilmi la xariiro la test gareynaa', '2024-05-05T04:08:16Z'::timestamptz),
('81ee0f96-86a6-557d-9962-33ade1055956'::uuid, 'e00e9b2f-94ed-5d0b-9a11-f51173a5303c'::uuid, 3493, 10058, 'Utaad people iyo population maxa xidhidh ah o ka dhaxeeya', '2025-07-12T04:21:46Z'::timestamptz),
('c71c4c8f-a8fa-5d43-a5c1-ff3ed2347938'::uuid, NULL::uuid, 3493, 11158, 'M.a
Well done, teacher.', '2025-10-14T07:38:03Z'::timestamptz),
('d2f5ed1b-442a-53dc-b81a-89eef252859d'::uuid, NULL::uuid, 3493, 11708, 'What is the different between methodology and design of researc', '2026-04-06T13:32:01Z'::timestamptz),
('dfd3aa95-76ed-59ea-9c9d-86d90f69d2d7'::uuid, NULL::uuid, 3493, 11708, 'What is the different between methodology and design of research', '2026-04-06T13:32:45Z'::timestamptz),
('53064c7f-6dcf-5a13-99ed-971ddd201820'::uuid, NULL::uuid, 3494, 5001, 'Mahadsanid Ustaad Alle haku sharfo.', '2023-04-06T18:40:10Z'::timestamptz),
('921cf602-3eb6-5858-99fe-591dac49ccb6'::uuid, NULL::uuid, 3494, 10205, 'Good', '2025-07-29T07:55:50Z'::timestamptz),
('e48f3f84-342c-5945-a90a-46a46380e8ad'::uuid, NULL::uuid, 3494, 11158, 'Great.', '2025-10-14T07:43:49Z'::timestamptz),
('00521381-8f77-57a7-9f3e-a2604aa80d1d'::uuid, NULL::uuid, 3495, 5001, 'Shukran ustaad hadda ayaan si fiican u fahmay parameters, Main Objectives, Specific objectives iyo research questions', '2023-04-06T18:57:14Z'::timestamptz),
('10d9ac9a-5f2c-5f9e-a22e-8e41e863ae4c'::uuid, NULL::uuid, 3495, 8426, 'Aad Baad UMahad Sanatahay Eng Wax badan baan kafahmay Coursekan , waxaan kaloo kugu amanayo Qaabka Aad usoobandhigtay.', '2024-12-14T08:29:46Z'::timestamptz),
('b35b528a-04de-59c6-9d74-1c74901e9a16'::uuid, NULL::uuid, 3495, 8589, 'what is the Domestic Violence', '2024-12-28T15:38:03Z'::timestamptz),
('042a92e1-c15b-5242-9454-d901dc6405f8'::uuid, '10d9ac9a-5f2c-5f9e-a22e-8e41e863ae4c'::uuid, 3495, 10058, 'Waad mahadsantahay eng,khayr allaha kusiyo inshallah', '2025-07-12T15:19:21Z'::timestamptz),
('ff5fea80-936f-529f-84cf-68a1aadf5b5c'::uuid, NULL::uuid, 3495, 10205, 'Thanks', '2025-07-29T07:56:25Z'::timestamptz),
('cd3f9eec-7a13-526a-944e-fe6ea9120c80'::uuid, NULL::uuid, 3495, 11158, 'Very good, teacher.
Thanks', '2025-10-15T07:14:46Z'::timestamptz),
('d00b0197-c7ae-53af-ac43-018b07bb9e15'::uuid, NULL::uuid, 3498, 5001, 'Very clear and understandable Ustaad,
Thanks for sacrifice and dedication', '2023-04-06T19:12:49Z'::timestamptz),
('dd4532a7-7fc1-527f-9a41-1b672449bf58'::uuid, NULL::uuid, 3498, 10205, 'Good', '2025-07-29T08:16:22Z'::timestamptz),
('15e975ab-f78b-5811-be50-91f16b3140a8'::uuid, NULL::uuid, 3498, 11158, 'Wonderfull.', '2025-10-15T07:35:06Z'::timestamptz),
('5e7abe8b-33ce-572c-ad39-8d46262108f3'::uuid, NULL::uuid, 3498, 11176, 'aad ayaan ugu qancay sharaxaad ustaadk aad ayaad umahadsanthy', '2025-10-17T03:01:28Z'::timestamptz),
('fba2a80e-7b12-533b-aec4-e32c0838f309'::uuid, NULL::uuid, 3499, 5001, 'Thanks Ustaad.

Well understood', '2023-04-06T19:31:14Z'::timestamptz),
('db07f092-5be2-50ef-9354-439803e5cc54'::uuid, NULL::uuid, 3499, 6358, 'Ustd scales sidee wax loogu cabiraa', '2024-05-04T14:44:20Z'::timestamptz),
('0b6117ac-38af-5722-9e4c-47d1cd8fae71'::uuid, 'db07f092-5be2-50ef-9354-439803e5cc54'::uuid, 3499, 1, 'Variable-ka Gender of the student in a class marki la cabirayo waa in category la adeegsado 1. Male 2. female si loo ogaado imisaa male ah imisa ayaasa Female ah waaana Norminal Scale 

inaad fahamtay rajeynaaa', '2024-05-04T15:46:02Z'::timestamptz),
('814b15f9-48b8-5916-8712-b6eae2fcefd0'::uuid, NULL::uuid, 3499, 10205, 'Well', '2025-07-29T08:19:10Z'::timestamptz),
('9476a6d8-fc60-5115-907d-fa5f13dbd845'::uuid, NULL::uuid, 3499, 11158, 'Great.', '2025-10-15T07:39:11Z'::timestamptz),
('3fac3848-2501-50e6-a372-d905cd870e9c'::uuid, NULL::uuid, 3499, 11542, 'maried , single ,windrower malahan wax kale sareen ah sida darteed waxaa ku tiri karnaa in ay yihiin categorical ( Qualitative ) gaar ahaan Nominal', '2026-01-17T18:46:24Z'::timestamptz),
('eec58d6b-2fa2-5d77-804c-937f3e2278f6'::uuid, NULL::uuid, 3500, 5001, 'Very clear Ustaad.
Thanks 🙏', '2023-04-06T19:50:49Z'::timestamptz),
('efe6c441-1c59-53b0-88c7-3f30840abb58'::uuid, NULL::uuid, 3500, 6414, 'Well Understood', '2024-06-26T11:32:47Z'::timestamptz),
('241364c7-bd58-52cb-bfb6-c0345d953da5'::uuid, NULL::uuid, 3500, 8589, 'what is the difference between variable and Hypothesis', '2024-12-28T17:30:09Z'::timestamptz),
('523e994a-d885-5f9c-9b9b-617c35e318a0'::uuid, NULL::uuid, 3500, 10205, 'Good', '2025-07-29T08:23:19Z'::timestamptz),
('0a42d00f-e2f8-5122-85df-181309b2f2e7'::uuid, NULL::uuid, 3500, 11158, 'Wonderfull.
M.a.', '2025-10-15T07:45:33Z'::timestamptz),
('968f855e-1adf-5b49-9f2d-ba3ef8dfe242'::uuid, NULL::uuid, 3500, 6481, 'Wonderfull m.a', '2025-10-20T10:17:35Z'::timestamptz),
('427db878-ebd0-521e-bd81-6a4ddcaf37f1'::uuid, NULL::uuid, 3502, 5001, 'Thanks ustaad', '2023-04-06T20:09:54Z'::timestamptz),
('05f98775-ab9b-5253-b702-5944249fc02c'::uuid, NULL::uuid, 3502, 6358, 'Research design sidee objective uga ogaan karaa', '2024-05-04T15:38:35Z'::timestamptz),
('3a65817b-1fc3-5f6c-8b26-bb67aa646f3b'::uuid, '05f98775-ab9b-5253-b702-5944249fc02c'::uuid, 3502, 1, 'Hadi hafka aan leeyahay iga dhex muuqdo ama aan ku gaari karo xisaabin waa Quantitative 
hadi kale ee aan u baahanahay inaaan xog faahfahsan inaan helo donayo iyo wax badan waa Qualitative', '2024-05-04T15:51:19Z'::timestamptz),
('f67c77fc-b8e9-56d2-a370-fbe3c44f6868'::uuid, '05f98775-ab9b-5253-b702-5944249fc02c'::uuid, 3502, 6358, 'Thnk you', '2024-05-04T18:18:27Z'::timestamptz),
('d000a1fb-5c4a-5b5c-a2c5-e35cc6b3d02d'::uuid, NULL::uuid, 3502, 10058, 'Mahadsanid ustad', '2025-07-12T17:59:50Z'::timestamptz),
('164e2e03-5d8e-599b-a707-9e81a5d2cf74'::uuid, '05f98775-ab9b-5253-b702-5944249fc02c'::uuid, 3502, 10240, 'thanks ustadi', '2025-07-15T11:27:34Z'::timestamptz),
('4bc7e9c4-4319-5bf0-9972-6866cbcc682d'::uuid, NULL::uuid, 3502, 10205, 'Thanks lecturer', '2025-07-29T08:31:34Z'::timestamptz),
('c0db105e-26b2-5593-ae6c-096a10cc30d8'::uuid, NULL::uuid, 3502, 11158, 'Mashallh. Usth you did very well. Thanks', '2025-10-15T07:58:37Z'::timestamptz),
('5586dfe7-15ad-5995-adc2-f4f90c99aa2c'::uuid, NULL::uuid, 3502, 6481, 'waa mahad santhy ustad', '2025-10-25T07:42:38Z'::timestamptz),
('2378d3da-2dfa-5324-a625-1f93896ef107'::uuid, NULL::uuid, 3502, 11542, 'today I knew that research design  is the heart over plaining of all your research process, it means if your research design is not being well means your research study will not be good enough', '2026-01-22T08:28:57Z'::timestamptz),
('bc14c689-6963-5a2d-9973-7c0ebd5574b8'::uuid, NULL::uuid, 3503, 5001, 'Well noted Ustaad
Thanks', '2023-04-06T20:30:47Z'::timestamptz),
('da3468d6-426b-5715-b9c4-32146bb5fc7d'::uuid, NULL::uuid, 3503, 6022, 'Thanks ustaad', '2024-01-09T14:03:11Z'::timestamptz),
('bd087a58-8025-5c5f-ae3c-c66684191317'::uuid, 'bc14c689-6963-5a2d-9973-7c0ebd5574b8'::uuid, 3503, 6022, 'Thnks', '2024-01-09T14:13:40Z'::timestamptz),
('b227c95a-f020-51e9-bc8b-684cdb160d68'::uuid, NULL::uuid, 3503, 6358, 'Sidee loogu baahanyahay markii la daraasaynayo quatitative in la helo qualitative', '2024-05-04T15:17:30Z'::timestamptz),
('e34400f5-c55c-55e2-a109-c602bcb03501'::uuid, NULL::uuid, 3503, 6358, 'Sidoo kale common methods of qualitative waxaan arka literature meeshaas faahfaahin ayaa rabaa', '2024-05-04T15:30:27Z'::timestamptz),
('71a44be8-425f-5f29-83a1-52fc16f452eb'::uuid, 'b227c95a-f020-51e9-bc8b-684cdb160d68'::uuid, 3503, 1, 'hadey macqul tahay suasha si kale igu dhig ima cada weli', '2024-05-04T15:46:43Z'::timestamptz),
('45cf698f-b95d-5119-ab53-21cb45eb9058'::uuid, 'e34400f5-c55c-55e2-a109-c602bcb03501'::uuid, 3503, 1, 'mararka qaaar waxaa jirtaa aney xog la aruurineyn ee kaliya wax walba oo arintaa aad bareysid xogihii hore laga qoray la is barbar dhigayo waxaana loo LR or SLR waxayna qeybka tahay Qualitative research', '2024-05-04T15:49:08Z'::timestamptz),
('d5d1b852-a939-5efb-a332-37ee7fc71e14'::uuid, 'b227c95a-f020-51e9-bc8b-684cdb160d68'::uuid, 3503, 6358, 'Wn fahmay', '2024-05-04T18:21:41Z'::timestamptz),
('307952ad-16fa-5667-9338-ac67ae8308c8'::uuid, 'bc14c689-6963-5a2d-9973-7c0ebd5574b8'::uuid, 3503, 10058, 'Mahadsanid istaad', '2025-07-12T18:19:46Z'::timestamptz),
('2775e8c4-9bb8-5272-aec2-916a23d35f8a'::uuid, NULL::uuid, 3503, 10205, 'Well understood', '2025-07-29T08:40:33Z'::timestamptz),
('594fddd2-d70e-5c4e-839b-cdd0e46a5044'::uuid, NULL::uuid, 3503, 11158, 'M.a thanks teacher well done.', '2025-10-18T05:21:00Z'::timestamptz),
('249e7532-e694-53e7-9ddc-29581297e7f7'::uuid, NULL::uuid, 3505, 10058, 'Mahadsanid', '2025-07-12T18:30:08Z'::timestamptz),
('b36728cd-ec66-59d7-bb28-97b18b258b2f'::uuid, NULL::uuid, 3505, 10205, 'Thanks', '2025-07-29T08:51:06Z'::timestamptz),
('daedd186-7f16-5fb9-a35c-4f8a0f0f7b75'::uuid, NULL::uuid, 3506, 10205, 'Good', '2025-07-29T09:22:11Z'::timestamptz),
('c4d63aa5-6b8d-51b0-8f14-0a40b7c49a20'::uuid, NULL::uuid, 3506, 11158, 'Very nice. Thanks.', '2025-10-18T06:20:11Z'::timestamptz),
('4023ca3b-355b-5ac5-b417-dd5bb02a9ea2'::uuid, NULL::uuid, 3507, 10205, 'Well understood', '2025-07-29T09:32:11Z'::timestamptz),
('56854ce1-a96a-5ab4-963a-879958fd8f28'::uuid, NULL::uuid, 3507, 11158, 'Wonderfull.', '2025-10-18T06:23:50Z'::timestamptz),
('095bd4cc-41d7-58ad-9040-eb8fafeb6c14'::uuid, NULL::uuid, 3508, 10205, 'Good', '2025-07-29T09:41:53Z'::timestamptz),
('bd37b251-f966-5a92-a8ed-ee553fa60abd'::uuid, NULL::uuid, 3508, 11158, 'Mashallh. Well done.', '2025-10-18T06:29:17Z'::timestamptz),
('49e5d45b-eb4e-57f3-a28a-344f95ef2254'::uuid, NULL::uuid, 3508, 11536, 'ustaad questionnaire ma qasab baa in hore loo adopted gareey oo hore loo isticmaalay oo lahaado reference', '2026-01-21T10:47:19Z'::timestamptz),
('d6f7f695-11b6-56f3-bdc2-d7b13f85abfd'::uuid, NULL::uuid, 3509, 10205, 'It was interesting', '2025-07-29T11:06:45Z'::timestamptz),
('2c2617e7-c2f7-5006-a541-9e1a7bd775eb'::uuid, NULL::uuid, 3509, 11158, 'Great.thanks.', '2025-10-19T08:30:45Z'::timestamptz),
('0faf8070-7239-54f7-ba15-2b450956a14d'::uuid, NULL::uuid, 3510, 5001, 'Mahadsanid Ustaad', '2023-04-07T17:30:55Z'::timestamptz),
('fd1dc224-df8c-5efa-9d12-8ef9a985060d'::uuid, NULL::uuid, 3510, 6358, 'Ustad research instrument waa inuu ka jawaba wixii loo design gareyay mxa loola jedaa', '2024-05-08T18:35:52Z'::timestamptz),
('be6dc556-757e-5fce-ade1-ee213e934f6a'::uuid, 'fd1dc224-df8c-5efa-9d12-8ef9a985060d'::uuid, 3510, 1, 'Waa inuu cabiriri karo wixi loo igmaday inuu cabiro si loogu aqoonsado inuu Valid yahay



Micnahedu waa inuu ku filanyhay toolka xog aruurinta inuu hubin karo ama na gaarsiin karo ama ku cabiri karno hadafkena hadi kale Valid maahan


Dhaman Sualahena ama instrudment questionskena waa in laga so diyaariyo Study objectiveskeena', '2024-05-10T03:59:52Z'::timestamptz),
('044511ab-5cb1-5258-a888-80513de9c4ff'::uuid, NULL::uuid, 3510, 6209, 'sharaxaada ayado socoto ayuu videoga go''ay ama dhamaaday', '2024-06-27T11:32:28Z'::timestamptz),
('51c009e6-6523-501c-8a78-232e967dfa15'::uuid, NULL::uuid, 3510, 10205, '👍', '2025-07-29T11:16:06Z'::timestamptz),
('de4e844c-2138-5852-bfff-1af6db5f1b78'::uuid, NULL::uuid, 3510, 11158, 'Good.', '2025-10-19T08:36:40Z'::timestamptz),
('455633fb-659b-5c8d-a473-619458546fee'::uuid, NULL::uuid, 3510, 11864, '100/20 then multiplied by 17 equals= 85%
therefore this paper is reliable, hence its Content validity index is higher than 75%.', '2026-04-21T17:12:54Z'::timestamptz),
('c54cf6e3-1589-523c-b1f3-bfcc47590922'::uuid, NULL::uuid, 3511, 6358, 'Ustad spilt -half ma famin', '2024-05-06T13:36:28Z'::timestamptz),
('3c70b2b2-fac9-5a96-93ae-abd0973ec042'::uuid, 'c54cf6e3-1589-523c-b1f3-bfcc47590922'::uuid, 3511, 1, '1. tets retest: waa hal form sida Questionnaire 2 mar xogta ku aruuriso 2 waqti kala duwan deetana jawaaba isu eegto>
2. Parallel forms: waa inaad at Sametime 2 Form sida Questionnaire iyo interview dhamaan responseska ku wareysato adigonn waqti dherada beer daren deetana is barbar dhigto
3. Split half technigue waaa inaad hal form is ticmaasho kaliya respondents-ka 2 u kala jebiso deetana aad isu eegto', '2024-05-06T17:54:12Z'::timestamptz),
('6fe93628-4d98-5a3a-836e-e06313752282'::uuid, 'c54cf6e3-1589-523c-b1f3-bfcc47590922'::uuid, 3511, 6358, 'Mhdsnd', '2024-05-07T13:54:18Z'::timestamptz),
('64d92fbc-196b-5330-805e-8e390c204a4b'::uuid, NULL::uuid, 3511, 10205, 'Good', '2025-07-29T11:53:33Z'::timestamptz),
('b3dabdde-1b34-5f3a-aafe-26b1b8e84d3b'::uuid, NULL::uuid, 3511, 11158, 'Great.rhanks', '2025-10-19T08:42:59Z'::timestamptz),
('024d5746-daf2-575b-a977-aa533e67f3d8'::uuid, NULL::uuid, 3511, 11864, 'The split-half technique is a popular method used in quantitative research to measure the internal consistency reliability of a test, survey, or questionnaire. It essentially checks if all parts of the assessment are contributing equally to what is being measured.

Here is a breakdown of the procedure, followed by practical examples.
The Split-Half Procedure

1. Administer the Instrument
You give the entire test or survey to a sample group of participants in a single sitting.

2. Split the Items
Once the data is collected, you divide the test items into two equal halves. The most common methods for splitting include:

    Odd-Even Split: Grouping all odd-numbered questions into one half and all even-numbered questions into the other. This prevents issues like participant fatigue from skewing the results of the second half.

    Random Split: Randomly assigning half the questions to one group and the remaining half to the other.

    Note: Simply splitting the test into the "first half" and "second half" is generally avoided, as participants often get tired or rushed toward the end, which can artificially alter the scores.

3. Calculate Scores for Each Half
For every single participant, you calculate two separate total scores: one for the first half of the items, and one for the second half.

4. Correlate the Halves
You run a statistical correlation (typically a Pearson correlation coefficient) comparing the scores from the first half against the scores from the second half across all participants. A high correlation indicates that both halves are measuring the same construct consistently.

5. Apply the Spearman-Brown Correction
Because splitting the test cuts its length in half—and shorter tests are inherently less reliable than longer ones—the initial correlation will underestimate the true reliability of the full test. To fix this, you apply the Spearman-Brown prediction formula to adjust the correlation coefficient and estimate the reliability of the entire, intact instrument. When running data through software like SPSS, this correction is usually calculated automatically.
Real-Life Examples

Example 1: Stock Assessment Quality Checklist
Imagine you are supervising a data collection team assessing the quality of fish delivery at a market. You use a 20-item quantitative checklist where observers score the condition of the catch. To ensure your checklist is a reliable measurement tool, you split the data. You compare the scores from the odd-numbered checklist items against the even-numbered items for a batch of deliveries. If the correlation is high (e.g., 0.85), you can be confident that the entire 20-item checklist consistently measures fish quality, rather than having conflicting or confusing metrics within the tool.

Example 2: Public Health Survey
Suppose you are conducting research for a public health initiative and distribute a 40-question survey measuring community access to clean water. After collecting the responses, you randomly split the 40 questions into two sets of 20. If a respondent scores highly on the first set of 20 questions, they should ideally score highly on the second set as well. If the statistical correlation between the two sets is low, it suggests some questions are poorly phrased or are measuring something else entirely, prompting you to revise the survey.', '2026-04-21T17:44:20Z'::timestamptz),
('01c14f0a-d27d-53af-b1ab-4ee7adcd83e2'::uuid, NULL::uuid, 4181, 10205, 'Well understood', '2025-07-29T12:44:51Z'::timestamptz),
('4a4f124a-90a9-5272-adf1-936a1ba881aa'::uuid, NULL::uuid, 4181, 11158, 'Wonderfull.thanks teacher.', '2025-10-19T08:51:38Z'::timestamptz),
('58d9e8da-9869-5cdb-ad58-7f91d3419c5c'::uuid, NULL::uuid, 4181, 6481, 'Thank you lecture', '2025-10-26T09:32:31Z'::timestamptz),
('9b34f92c-b0a4-582e-9648-9fdc8747f588'::uuid, NULL::uuid, 4182, 6358, 'Z score ma waxay xiirir ka leedahy confident interval', '2024-05-07T14:45:50Z'::timestamptz),
('f70a2667-5cd7-5c3e-9280-0be9f1aa6229'::uuid, NULL::uuid, 4182, 6358, 'Ustd Z=1.95* for a 95% confidence level) inraan isharax', '2024-05-07T17:46:31Z'::timestamptz),
('548f6a4a-4a57-5073-89d8-871daab2396d'::uuid, 'f70a2667-5cd7-5c3e-9280-0be9f1aa6229'::uuid, 4182, 1, 'Waa Given 

Marwalba oo confidance intervalka testiga ku samayneyso yahay 95% Z waxay u dhigantaa 1.96', '2024-05-10T03:56:59Z'::timestamptz),
('19f6536b-d92f-5c73-9345-bf3c4c17858c'::uuid, NULL::uuid, 4182, 10205, 'The formula is not clear I partially understood', '2025-07-29T12:59:58Z'::timestamptz),
('be569086-018a-59cd-ab7e-8b6202c73d74'::uuid, NULL::uuid, 4182, 11158, 'M.a great and well explained', '2025-10-19T09:00:58Z'::timestamptz),
('f98753bb-48a4-5bd9-a585-87777dfffb26'::uuid, NULL::uuid, 4182, 11524, 'The formula is very straight forward. Thanks dear teacher.', '2026-01-24T14:09:25Z'::timestamptz),
('78150709-1413-5c6b-b20d-03de91d0ab76'::uuid, NULL::uuid, 4183, 6358, 'Ustd hal daraaso dhexdeed labo procedure makubdooran karaa. Tusale in aan ardayda inaan ku doorto systematic ,sido kle mamulka iyo macalimiinta inaaf udoorto purposive', '2024-05-07T14:23:29Z'::timestamptz),
('838a740f-22d1-557f-9453-9aa8ee6783e4'::uuid, '78150709-1413-5c6b-b20d-03de91d0ab76'::uuid, 4183, 1, 'haaa waad sameyn kartaaa', '2024-05-07T16:24:57Z'::timestamptz),
('e9cec3f2-4b04-541b-941e-e0c5def7b4f7'::uuid, NULL::uuid, 4183, 8886, 'asc ustaad waa ku salamay waxaan rabaa in aan kuwaydiiyo. 
sidee ayaan tirakoob ugu samaynkaro  unknown papulation .
iyo sidi aan sample uga qaadan karo', '2025-02-14T13:42:24Z'::timestamptz),
('7404e467-dc86-5449-8bcd-25b091bf6124'::uuid, NULL::uuid, 4183, 10205, 'Ok', '2025-08-03T09:45:05Z'::timestamptz),
('0479387e-92b5-52de-a454-a9addd3455e2'::uuid, NULL::uuid, 4214, 6358, 'Ustd Erayga Variable wan ku wareeray,hore wan usoo qatay lkn waa iga dhaafhici wayay ilaa hada. Waxaan ufahamy inuu yahay laba shey oo isi saameya ama aan isi saameyn', '2024-05-11T14:00:02Z'::timestamptz),
('222aa057-61b9-5eb1-bbee-496a1092be36'::uuid, NULL::uuid, 4214, 6358, 'Sido kale univariate ,bivariate and multivariate ma fahmin', '2024-05-11T14:04:00Z'::timestamptz),
('0cf06998-a46f-5096-8134-59817af4e011'::uuid, '222aa057-61b9-5eb1-bbee-496a1092be36'::uuid, 4214, 1, 'hadi xogtu ka hadlayso kaliya hal variables waa univariate
hadii ay 2 variable ka hadlayso xogtoodna waa Bivariate
hadii 2 ka badan ka hadlaysana waa Multivariate', '2024-05-13T16:53:09Z'::timestamptz),
('86cb6e03-4657-5455-bd42-e533bb2c7e2d'::uuid, '0479387e-92b5-52de-a454-a9addd3455e2'::uuid, 4214, 1, 'waxa la donayo in la cabiro ama la baaro ayaa vaiable ah', '2024-05-13T16:53:51Z'::timestamptz),
('6dda41a5-ee08-5691-92c2-f8e6e73287c6'::uuid, NULL::uuid, 4217, 1989, 'Asc, Allahmdullilah,  waxan sinabad ah igu dhamaadey course keyga. BRCE , Laambad e-learning platform iyo Macalinkeyga Eng. Walanwal oo course Research methodology bixinaayeyba waxaan idin Leeyahay waa mahadsantihiin Rer BRCE, iyo laambad, Qaasatan Eng.  Walanwal oo ahaa macalin keyga course intaan course kale ku kulmeeyno mhdsndn.', '2022-08-27T09:51:34Z'::timestamptz),
('cda76c69-33c8-5d63-8ea0-644ec34c3068'::uuid, '6dda41a5-ee08-5691-92c2-f8e6e73287c6'::uuid, 4217, 1989, 'Xadaan Qiimeeyo course ka iyo macalin kaba 5/5.', '2022-08-27T09:53:17Z'::timestamptz),
('af734f52-ddbc-56a3-acc1-888804c96d89'::uuid, NULL::uuid, 4217, 2076, 'well done', '2023-01-19T14:45:41Z'::timestamptz),
('9c88dde0-a007-5a39-8711-4d703303b106'::uuid, NULL::uuid, 4217, 4677, 'well done , thank you teacher you are very fantastic in explanation in this course keep going.', '2023-01-19T16:23:11Z'::timestamptz),
('c9e3b5b0-b8ef-5d5c-bc84-41e492b25b84'::uuid, '6dda41a5-ee08-5691-92c2-f8e6e73287c6'::uuid, 4217, 4630, 'Asc dhamaan waxaan salaamayaaa Inta aan ku midownay laambad.com arday iyo macalimiin intaba.

Marka xigta waxaaan ku qiimeeyay macalinka iyo course-kaba marka aaan  u fiiriyo intaaan ka fahmay Anni ahaaan 4
Marlabaad mahsanidiin 
Benaaadir research and consultancy Evaluation.', '2023-02-06T06:13:18Z'::timestamptz),
('cc0be378-1889-5877-891c-f4b79be0d58e'::uuid, NULL::uuid, 4217, 5019, 'Well done Ustaad 
MahaDsaniD ustaad si fiican baan u fahmay', '2023-04-09T18:08:36Z'::timestamptz),
('4f38a53d-6dbd-567b-b373-5037c03907cb'::uuid, NULL::uuid, 4217, 4916, 'marka kowad wax mahad leh Allah swt oo nosurta giliyey 
inaan qadano madadan cilmi barista qeybteda kowad .
marka xigta waxan u mahadcelina Banadir Research oo waxban ka faaidni 
aad ayaad umahadsantihin xarunta Banadir research and consultant .', '2023-05-03T13:32:08Z'::timestamptz),
('78c605a2-9362-5ee7-a06f-a08e530f3290'::uuid, NULL::uuid, 4217, 5054, 'Well done thank you so much ustad', '2023-06-02T03:51:46Z'::timestamptz),
('e63d2986-d5f6-5fec-a2f3-5a70587c7329'::uuid, NULL::uuid, 4217, 4674, 'mahadsanid ustaad aad iyo  aad baan uga faaiday course-kan', '2023-06-02T16:21:02Z'::timestamptz),
('ffaf736c-4383-5895-b513-ad4fddcf71e3'::uuid, NULL::uuid, 4217, 5520, 'mahadsanid Ustaad', '2023-06-24T10:02:23Z'::timestamptz),
('a6c2a307-6bac-5455-bd2b-25f079febceb'::uuid, 'ffaf736c-4383-5895-b513-ad4fddcf71e3'::uuid, 4217, 5517, 'aad ayaad u mahadsan thy
ustaad', '2023-07-17T14:24:03Z'::timestamptz),
('476bd0cd-3e7d-5f64-85d4-324140a0a95b'::uuid, NULL::uuid, 4217, 5432, 'Asc ustaad runtii si fcn ayaan u fahmay course sadaan mahadsanid', '2023-08-07T13:50:50Z'::timestamptz),
('50e97ebe-3a1f-5f6a-948b-c6aa45eb3e5b'::uuid, NULL::uuid, 4217, 5528, 'mnsha allah alxamdulilah 
si fcn ayaan wax uga fahmay 
allah inaga dhigo kuwi ku anfaca cilmiga research ah waxa kala ugu mahadcelinya allah ino isorta galiyy iyo mclintii waqtiga dher jensiga ingu bixiyy mnsha allah mhdsnd', '2023-08-08T05:38:10Z'::timestamptz),
('3df723b4-d16e-5f03-ad7e-1dc3a3457d2a'::uuid, NULL::uuid, 4217, 5868, 'masha allah waan fahmay macalinkana aad ayaan ugu mahad celinayaa', '2023-11-29T08:18:26Z'::timestamptz),
('5c8640f7-1804-578b-9a62-093249b871e3'::uuid, NULL::uuid, 4217, 5896, 'Mahadsanid ustaadi', '2023-12-29T03:14:18Z'::timestamptz),
('acba8d61-0cbf-5912-961c-0f6ab03c3c8d'::uuid, NULL::uuid, 4217, 6768, 'MAHADSANID USTAAD. 🙏', '2024-08-20T06:48:56Z'::timestamptz),
('aa9f1bd5-542c-5181-bdee-17e32ad4ec71'::uuid, NULL::uuid, 4217, 6762, 'Msha allah ustaad aad baad u mahadsan tahay.
Wax badan baa ii bidhaamay  👋👋', '2024-09-23T14:13:11Z'::timestamptz),
('9972206c-b046-5139-bcdf-321e3e8bfcc6'::uuid, NULL::uuid, 4217, 8438, 'macalin abdinuur aaad baad u mahadsanthy wax ka fahamay coursdan wax badan oo iga maqnaan sioo kle waxaan ka mahdacelin balaqada oo ah mid wax badan la fahmyo shugran maclin', '2024-12-28T07:49:45Z'::timestamptz),
('78dfaba8-4aa7-57d4-baf0-b875d7db2252'::uuid, '9972206c-b046-5139-bcdf-321e3e8bfcc6'::uuid, 4217, 10058, 'Thanks ustad,for your cascading the sikll to the new generation ,let me know it is available proposal writing sample on the resource section for reference,highly appreciated.', '2025-07-22T04:35:46Z'::timestamptz),
('478d1de6-a1f5-5367-8da4-f3744023c917'::uuid, NULL::uuid, 4217, 9360, 'Done✅️', '2026-07-24T10:41:22Z'::timestamptz),
('1fb42ff2-e9cc-59a4-8004-0215ca56a055'::uuid, NULL::uuid, 4303, 2076, 'Introduction ka markan fur is idhaa video one daawo ayuu leeyhy Anoo soo daawaday kaas.', '2022-11-04T19:52:58Z'::timestamptz),
('cfeae256-5d00-5cf8-9763-0f090596c2f2'::uuid, '1fb42ff2-e9cc-59a4-8004-0215ca56a055'::uuid, 4303, 2046, 'Mark as Complete ku dhufo markaa muuqaalka dhamaysato', '2022-11-11T12:27:08Z'::timestamptz),
('f6aa5777-00e3-5b1c-b24b-42c22968f640'::uuid, NULL::uuid, 4303, 2746, 'markan introductionka fur is dhaho video1 so daawo ayuu leyahay wana so daawaday maxan sameya?', '2022-11-15T18:06:24Z'::timestamptz),
('d98df3d4-cdce-577c-afbd-72a2d201f8d4'::uuid, NULL::uuid, 4303, 4868, 'Hi friends', '2023-03-07T07:02:26Z'::timestamptz),
('566eda8c-c4d9-5eb8-9f04-0fc388c6d1e2'::uuid, NULL::uuid, 4303, 5022, '❤️', '2023-04-06T01:18:50Z'::timestamptz),
('ac1ab67a-a298-59d0-b74e-c9a4f1547c26'::uuid, NULL::uuid, 4303, 5047, 'Ye it''s very good', '2023-04-06T08:09:05Z'::timestamptz),
('4de2c558-61c0-50a5-95c2-ce16d3e2306c'::uuid, NULL::uuid, 4303, 5001, 'Mahadsanid Ustaad.
Waan fahmay', '2023-04-06T10:16:01Z'::timestamptz),
('d406af25-eb5c-576e-87e2-e8154310f46f'::uuid, NULL::uuid, 4303, 5019, 'MahaDsaniD ustaad', '2023-04-06T10:46:58Z'::timestamptz),
('de0f7423-60bd-5c64-8a92-373d891ec833'::uuid, NULL::uuid, 4303, 5174, 'Well done', '2023-04-07T19:47:19Z'::timestamptz),
('51c25acf-f538-5358-ae4c-9fb66df1d537'::uuid, NULL::uuid, 4303, 4642, 'Good', '2023-04-09T23:45:34Z'::timestamptz),
('1f47ca1a-50fe-507c-926a-b8a7ac5bbe33'::uuid, NULL::uuid, 4303, 4978, 'Hgg', '2023-04-11T17:22:21Z'::timestamptz),
('30b120c2-ed57-5d12-be7e-3c936ca12981'::uuid, NULL::uuid, 4303, 5535, 'Asc ustaad mark completion ma isoo baxayso', '2023-06-15T16:07:17Z'::timestamptz),
('f2772b10-02e8-55f5-b639-bbcbcb41d09c'::uuid, '30b120c2-ed57-5d12-be7e-3c936ca12981'::uuid, 4303, 3, 'hadaaney kusoo baxayn waxaan rajeynaa inaad horey u dhahde fadlan cashirka xiga inaad darato isku day', '2023-06-18T08:32:56Z'::timestamptz),
('40022f47-56a3-55bf-beb6-6d6fe848f407'::uuid, NULL::uuid, 4303, 5548, 'Asc masha allh waa good lecture  cidsi waxaan jeclan lahaa in lagu so daro program  ah sida vedio iyo sawir loo hagaajiyo logu sameyey jarjar vedio iyo sawirada photsheet', '2023-06-18T13:00:59Z'::timestamptz),
('d58a7a38-f21e-5cc1-9221-33c6c78f2d7c'::uuid, NULL::uuid, 4303, 5618, 'I started now, so can''t give evaluation about Banaadir Research, but till now every goes well.', '2023-06-29T19:10:34Z'::timestamptz),
('32e8628f-54be-593b-8904-ea1459515c45'::uuid, NULL::uuid, 4303, 5651, 'Mark as completed ma muuqato', '2023-07-19T09:18:51Z'::timestamptz),
('075f1485-33a8-50eb-be49-f2c6b785943f'::uuid, NULL::uuid, 4303, 5612, 'I what happened in the lesson.It cannot moving forward', '2023-07-20T07:18:39Z'::timestamptz),
('c738c29e-67bb-5ca6-bcc0-3b8e6c52a738'::uuid, '075f1485-33a8-50eb-be49-f2c6b785943f'::uuid, 4303, 3, 'Mark As Complete ma ku dhufatay', '2023-07-31T15:08:23Z'::timestamptz),
('98f1bb14-e45b-55af-993a-3be1b3b899e4'::uuid, '32e8628f-54be-593b-8904-ea1459515c45'::uuid, 4303, 3, 'Horey ayaad ugu dhufatay fadlan Cashirka xiga u gudub wuu ku shaqaynaaa hubaal waaye', '2023-07-31T15:08:54Z'::timestamptz),
('6c8422e8-6d51-560c-b0e4-6b6a9fa2f2c6'::uuid, NULL::uuid, 4303, 1916, 'Asc', '2024-01-24T16:27:22Z'::timestamptz),
('2d435090-06ab-58a5-a3f7-1bc055f46fc6'::uuid, NULL::uuid, 4303, 6209, 'Asc', '2024-02-12T21:17:00Z'::timestamptz),
('423e9c12-c874-5c89-bad3-b988d20e28c7'::uuid, '6c8422e8-6d51-560c-b0e4-6b6a9fa2f2c6'::uuid, 4303, 6209, 'Wcs', '2024-02-12T21:17:48Z'::timestamptz),
('d894c34d-0b88-52ac-b187-67e24f62eac8'::uuid, NULL::uuid, 4303, 6245, 'Wcs', '2024-03-14T17:28:44Z'::timestamptz),
('35038cd5-d2c0-5e76-a640-9998b161f1ec'::uuid, NULL::uuid, 4303, 5014, 'Asc ustad, Mark as complete masoo baxeyso after completion video', '2024-03-26T06:04:56Z'::timestamptz),
('939a146c-1050-51b5-9e9d-3c17eadf129e'::uuid, '35038cd5-d2c0-5e76-a640-9998b161f1ec'::uuid, 4303, 3, 'waxaa macqula muqalkaas inaad horey marck as complete u dhahdey kaliya cashirka xiga toos u daawo', '2024-04-01T06:15:19Z'::timestamptz),
('a61b0099-840f-5096-b702-80f74f84b15a'::uuid, NULL::uuid, 4303, 6405, 'Asc ustaad qeebtan waan dhageystey waxaana ubaahnaa qeebta cashiraanta', '2024-05-28T10:21:07Z'::timestamptz),
('060c0ca8-4dc6-5cd1-813f-da0178a88680'::uuid, NULL::uuid, 4303, 6383, 'Thanks ustaad', '2024-07-05T03:54:08Z'::timestamptz),
('244c2f45-25a7-5b9c-86bb-58fcecf9d98f'::uuid, '060c0ca8-4dc6-5cd1-813f-da0178a88680'::uuid, 4303, 6548, 'ustaan wadhageys ty waxan ubahnaa qaybtii cashirada', '2024-07-22T12:21:52Z'::timestamptz),
('020b0a06-2c1f-5946-88ff-fa7e014659f6'::uuid, '244c2f45-25a7-5b9c-86bb-58fcecf9d98f'::uuid, 4303, 1, '610887755 anaga so xiriir plz', '2024-07-23T06:33:15Z'::timestamptz),
('e041d078-cba8-5158-ac74-237147a5d5f9'::uuid, NULL::uuid, 4303, 6779, 'asc', '2024-08-14T17:07:23Z'::timestamptz),
('ddd5a7be-099c-5698-8c3f-4565583cc033'::uuid, 'e041d078-cba8-5158-ac74-237147a5d5f9'::uuid, 4303, 1, 'wacs walal sidaee ku cawinaa, cabashadaada halkaan kuso muji ama nala so xiriir 610887755', '2024-08-14T18:00:23Z'::timestamptz),
('8b2c548d-c2a8-52cf-b39d-e5dc56ec4a0a'::uuid, NULL::uuid, 4303, 5471, 'Mahadsanid ustaad', '2024-09-08T16:27:25Z'::timestamptz),
('71eeb817-f363-5c7f-9241-354f3832c88f'::uuid, NULL::uuid, 4303, 2018, 'thans', '2024-09-08T18:27:42Z'::timestamptz),
('df585a3d-c00a-515a-9261-9b6815f83e65'::uuid, NULL::uuid, 4303, 2018, 'thanks', '2024-09-08T18:28:07Z'::timestamptz),
('8ce14e29-8f6f-504d-9315-f4c707a883bf'::uuid, NULL::uuid, 4303, 7004, 'Sxp gaabkee logaa guudbaa cashaarkii aad dawatey', '2024-09-09T17:50:12Z'::timestamptz),
('57babf2f-60ae-58cb-b7aa-9b3d39cd8695'::uuid, NULL::uuid, 4303, 7045, 'Waad mahadsan tahay ustaad sida wanaagsan ee aad noogu sharxday.', '2024-09-09T19:23:39Z'::timestamptz),
('664d2e3f-5e7f-5af1-90a3-74a40e28ae92'::uuid, NULL::uuid, 4303, 6168, 'A', '2024-09-24T15:29:27Z'::timestamptz),
('67337ef8-05c0-5887-8911-1092b8935011'::uuid, NULL::uuid, 4303, 7164, 'I registered lambad learning. Thank you  alot.', '2024-10-05T06:55:15Z'::timestamptz),
('72105a3d-b415-557d-86df-cd8db33bc92f'::uuid, '67337ef8-05c0-5887-8911-1092b8935011'::uuid, 4303, 1, 'Soo dhawaaw, hambalyo ku leenahay waxaad furatay Research methodology process level waa course-ka 1aad Diploma in Applied Research and Statistics waan ku faraxsanahay inaad cashirkii 1aad dhamaysato... si caawimad dhamaystiran u hesho iyo xogta ka dhiman nagala so xirir 610887755 whatsappka', '2024-10-05T06:57:58Z'::timestamptz),
('d4dd506f-641e-5111-903a-cb33474853dd'::uuid, NULL::uuid, 4303, 7100, 'MASHA ALLAH ALLAHA KUBARAKEEYO UST WALANWAL', '2024-12-02T02:09:19Z'::timestamptz),
('5e510646-7387-5cd7-8ee8-d9b117ad66b0'::uuid, '67337ef8-05c0-5887-8911-1092b8935011'::uuid, 4303, 8730, 'Mahadsaniidiin', '2025-01-08T07:08:25Z'::timestamptz),
('eeaf2436-317f-5adb-8d4f-cd1ec6146f19'::uuid, NULL::uuid, 4303, 8730, 'Mahadsaniidiin', '2025-01-08T07:09:49Z'::timestamptz),
('3718312d-5b83-5d90-8b79-4ae1f98dfdb6'::uuid, NULL::uuid, 4303, 8730, 'Cashiradii way ii furmi la yihiine mxaa xal', '2025-01-09T03:05:31Z'::timestamptz),
('6a05db08-adc5-5ee5-8bc3-f74005d32cb2'::uuid, NULL::uuid, 4303, 8730, 'Mahadsaniidiin', '2025-01-09T10:30:16Z'::timestamptz),
('89817090-f457-5f46-aeb9-a7523c1e4202'::uuid, NULL::uuid, 4303, 9153, 'Casharka 1aad Certificate of completion waa dhameystay', '2025-03-05T19:34:27Z'::timestamptz),
('bd9065d7-6d61-543f-a2f9-ffc4dfd9dc0d'::uuid, NULL::uuid, 4303, 9156, 'Thanks', '2025-03-06T07:55:52Z'::timestamptz),
('629e14dc-c330-5469-88a1-c8dc1cfc27a3'::uuid, NULL::uuid, 4303, 9476, 'This clip reads me, how  can do the next video', '2025-04-06T12:56:14Z'::timestamptz),
('12beb990-51ae-5c68-8e66-234429fdd711'::uuid, NULL::uuid, 4303, 9476, 'This clip repeats me , how can i watch the next video.', '2025-04-06T12:57:22Z'::timestamptz),
('118a71de-1fae-528d-b1a2-3908698b2967'::uuid, NULL::uuid, 4303, 9792, 'Error buu isoo qorayaa', '2025-06-01T13:12:10Z'::timestamptz),
('d0ffa931-1ea1-5ef9-8c9c-46fd25d98f25'::uuid, NULL::uuid, 4303, 5099, 'Error buu isoo qoray.', '2025-06-20T14:53:58Z'::timestamptz),
('1f9ea3ae-78c8-54ae-bcc0-273431004b5d'::uuid, NULL::uuid, 4303, 10189, 'thnks', '2025-07-09T08:41:44Z'::timestamptz),
('7f3d113a-e45d-5817-b4fa-caade5af6f01'::uuid, NULL::uuid, 4303, 10193, 'Mahadsanid macalin', '2025-07-09T10:49:54Z'::timestamptz),
('65c6dddd-a8d6-5a90-bd5d-03ebeb2bd87e'::uuid, NULL::uuid, 4303, 10199, 'Thanks ustaad, 
Let''s start journey..', '2025-07-09T14:08:26Z'::timestamptz),
('51fd81d0-92e4-56ba-b21a-679e670bd219'::uuid, NULL::uuid, 4303, 10058, 'ad ayad u mahadsantahay ustaad', '2025-07-09T14:20:55Z'::timestamptz),
('5402cd11-d847-575c-bf41-d230a91b9be6'::uuid, NULL::uuid, 4303, 10203, 'thanks', '2025-07-10T07:31:48Z'::timestamptz),
('6f022f52-5684-506b-a4d8-236d6498742c'::uuid, NULL::uuid, 4303, 10196, 'Thank you', '2025-07-11T16:03:57Z'::timestamptz),
('7e2d2345-db3c-5688-824e-6333e280838f'::uuid, NULL::uuid, 4303, 10190, 'Good', '2025-07-12T03:31:03Z'::timestamptz),
('7f3a140e-ecf2-5bc7-bc70-f343814dbb66'::uuid, NULL::uuid, 4303, 10214, 'get it let start', '2025-07-12T19:35:33Z'::timestamptz),
('6705556a-aac2-5b43-9e2b-6cd024ee65c4'::uuid, NULL::uuid, 4303, 10225, 'Good', '2025-07-13T07:24:50Z'::timestamptz),
('f381d18a-eb78-5300-862e-c83c692c544a'::uuid, NULL::uuid, 4303, 10205, 'Ok thank you', '2025-07-13T09:14:41Z'::timestamptz),
('69d7fdfc-67ad-5f70-849a-dcd7aa5fbded'::uuid, NULL::uuid, 4303, 10230, 'good', '2025-07-13T12:16:54Z'::timestamptz),
('07cd9779-7962-5ad5-90e1-2d5bc778fdbc'::uuid, NULL::uuid, 4303, 10236, 'Good', '2025-07-14T08:01:50Z'::timestamptz),
('bb435bfb-e2bb-5a99-b41d-e5290e4ed9d8'::uuid, NULL::uuid, 4303, 10273, 'Nice', '2025-07-17T15:28:39Z'::timestamptz),
('0d4af14a-f17f-54c1-be25-b2bea4532530'::uuid, NULL::uuid, 4303, 10271, 'Abdukadir Hassan Sheikh joined from today', '2025-07-21T14:19:03Z'::timestamptz),
('88519274-121a-51f2-9924-4e2b1e801ea5'::uuid, NULL::uuid, 4303, 1909, 'Hi', '2025-09-26T16:00:47Z'::timestamptz),
('4742210d-46fe-5e5e-8807-fb58df3bcc77'::uuid, NULL::uuid, 4303, 11172, 'Hi', '2025-10-13T07:03:14Z'::timestamptz),
('40428ea0-bd1c-59dd-9edf-a233400c5b1c'::uuid, NULL::uuid, 4303, 12678, 'Good', '2026-10-11T08:34:12Z'::timestamptz),
('e091a17c-a1da-5666-b3d9-2289e31cff66'::uuid, NULL::uuid, 4486, 1971, 'Waa dhameestiray cashir kan', '2022-11-05T09:18:52Z'::timestamptz),
('ba75b4fc-6a2e-587a-b1f0-66c14813165e'::uuid, NULL::uuid, 4486, 3105, 'Wn dhameysty ustaad', '2022-12-11T11:43:15Z'::timestamptz),
('4b5d4767-1282-5f00-a263-d80cbddd5c84'::uuid, NULL::uuid, 4486, 3105, 'Waa documents kaas oo loogu tala galay in lagu hago projectiga si hy ada ama shirkada looga helo fun.', '2022-12-11T11:47:52Z'::timestamptz),
('22a4dcca-1bfa-5ab6-b112-595da8af9b12'::uuid, NULL::uuid, 4486, 1997, 'Nice course', '2022-12-30T18:50:22Z'::timestamptz),
('c99d4eec-c5f3-5ddc-8256-a5fccb6d10ec'::uuid, NULL::uuid, 4486, 5596, 'A Project proposal is A project management Document that''s used to define the objectives and Requirements of a Project.', '2023-09-08T05:26:42Z'::timestamptz),
('f4817c26-7452-518a-a372-95e275636995'::uuid, NULL::uuid, 4486, 5890, 'Project is a defined as a sequence of tasks that must be completed to attain a certain outcome.', '2023-11-13T19:07:29Z'::timestamptz),
('c6c99afc-eb1b-59d0-b9cd-ee01dcec18f8'::uuid, NULL::uuid, 4486, 6069, 'Good', '2024-01-08T18:02:21Z'::timestamptz),
('89f7749b-2ec7-5899-b0ac-362e7ea3b359'::uuid, NULL::uuid, 4486, 6060, 'asc ustaad course da resource ma lahan miyaa ?', '2024-01-20T08:35:44Z'::timestamptz),
('0093f949-e4e1-5a16-9b36-0e14b11e2610'::uuid, NULL::uuid, 4486, 6071, 'Well defined', '2024-01-21T12:32:18Z'::timestamptz),
('35f39f03-47f9-5e53-a7c2-8e4df76fffb7'::uuid, NULL::uuid, 4486, 6304, 'What Is difference between international community and Sponser?', '2024-04-04T10:14:59Z'::timestamptz),
('b32a8800-3591-5b3f-8639-642c8823382b'::uuid, NULL::uuid, 4486, 6147, 'Good', '2024-05-03T07:21:11Z'::timestamptz),
('a2af726d-390a-5b74-b6c2-bc51b3e4d828'::uuid, NULL::uuid, 4486, 6795, 'Good', '2024-08-29T19:03:07Z'::timestamptz),
('fc5c5e11-8fa7-50c6-8d54-db1d7404fd6a'::uuid, NULL::uuid, 4487, 3921, 'Resourses maleh miya casharada', '2022-12-04T13:51:23Z'::timestamptz),
('08a9569a-527b-5372-ac3e-76c8547d0d38'::uuid, NULL::uuid, 4487, 6304, 'Guidelines  noooc walba oo proposal ah iyo sample ma heli karnaa', '2024-04-04T10:25:35Z'::timestamptz),
('73e1b728-146a-5322-8fd2-2c0c404616dd'::uuid, NULL::uuid, 4487, 6209, 'Ustaad sample maheli kara types of proposals', '2024-05-30T12:40:22Z'::timestamptz),
('f76ecc4d-5bba-5ff3-a829-fdc00ecba07f'::uuid, NULL::uuid, 4492, 1971, 'Ustaad saake ilaa waqtigaan oo ah duhur kadib wep waan dawaan la ahay casharadi culees awgii maxa sameyaa', '2022-07-06T10:15:20Z'::timestamptz),
('98f938ca-b0ec-5863-bdfc-dca326af94e1'::uuid, NULL::uuid, 4492, 6358, 'Ustad meesha Hodan ay ku qorantahay oo ah Organization, kwrn hadii ay shaqsiyaad qorayaan sida Cali iyo omar oo kle', '2025-01-11T19:17:53Z'::timestamptz),
('147bd2d4-7dbd-50b7-b3b6-35569b93b930'::uuid, '98f938ca-b0ec-5863-bdfc-dca326af94e1'::uuid, 4492, 6358, 'Ma dhihi karaa waxaa qoray hebel iyo hebel oo aan organization ahayn', '2025-01-11T19:18:57Z'::timestamptz),
('b40f4c1b-0989-579c-86df-ea4e7b064ebe'::uuid, NULL::uuid, 4495, 2011, 'Note ka se u helaa', '2022-09-22T10:41:28Z'::timestamptz),
('8e373c13-c69b-550f-9813-b8a9b7e0bd1e'::uuid, NULL::uuid, 4499, 6194, 'Ustaadii proposal qoran isaga oo PdF ah bal noo soo dir si aan practice ugu sameyno', '2024-11-08T15:28:52Z'::timestamptz),
('99c9ef54-f4e3-59b1-ae06-87ed1f0c9352'::uuid, '8e373c13-c69b-550f-9813-b8a9b7e0bd1e'::uuid, 4499, 1, 'Qeybta resource ka degso ustaad', '2024-11-09T08:05:05Z'::timestamptz),
('2fc4c48d-ba2e-594e-9708-9c5458b663bc'::uuid, NULL::uuid, 4500, 1989, 'Asc, Teacher, I hope you are doing well. 

I am emailing to let you know that there are some materials ( file, PowerPoints) not attached or posted in the platform. 

Such as; writing Research proposal and following sections. 
I would appreciate for recieving that documents.

Best regards,

Abdullahi Gobanimo 
aissack@cu.edu.so', '2022-08-25T10:01:02Z'::timestamptz),
('271794d1-065d-57a6-95b0-17484f8ddf16'::uuid, NULL::uuid, 4500, 6358, 'Ustad plagiarism oo ah in xog ama qoraal uu qof laha aad soo qadatid iyo refrence oo ah tixraac mxaa udhaxeeya labadaas', '2024-05-10T14:16:17Z'::timestamptz),
('4e2aa963-bda4-59ad-afcc-f82b16216ea2'::uuid, '271794d1-065d-57a6-95b0-17484f8ddf16'::uuid, 4500, 1, 'Plagiarism waa inaad xog qofi leeyahay so qaadato adigoon citation u sameyn iyo paraphrasing.

Reference- waa inaad citaa qoraalka so qadatay aad xusto citationkuna waa qeyb ka mida reference-ga, hadaba hadaaney reference u sameyn qoralkaaada iyo paraphrising waxaa ka dhalan dona Plagiarism.', '2024-05-11T10:56:13Z'::timestamptz),
('62753d69-4b51-548c-bb11-708972789062'::uuid, '271794d1-065d-57a6-95b0-17484f8ddf16'::uuid, 4500, 1, 'Paraphrising-kuna waa inaad qoralka marka aad doneyso hesho aadnaan sida uu yahay same words aadnaan u dhihin ee your own words isticmaasho farsamoyinka lagu xaliyo iyo tools-ka loo adeeegsanayana waaan qaadan donaa in R2

midaas micnaheedu maahan in reference laga maarmayo hadii paraphrising aad ku sameyso qoraayo hadalkisa lkn micnihii aya uu weli isagu leyahay.', '2024-05-11T10:58:48Z'::timestamptz),
('aa2fbebb-912e-580d-98f9-4e94b83a9f48'::uuid, '271794d1-065d-57a6-95b0-17484f8ddf16'::uuid, 4500, 6358, 'Thnk you', '2024-05-11T13:45:13Z'::timestamptz),
('6554c6f6-c071-5db2-aaaf-282f6ba49ec5'::uuid, NULL::uuid, 4500, 9127, 'Thanks ustaad', '2025-07-25T18:32:50Z'::timestamptz),
('33488b94-8def-52c4-bca0-708aa099c6ba'::uuid, NULL::uuid, 4500, 9490, 'well information', '2025-10-21T16:09:30Z'::timestamptz),
('4941e66d-f5d2-59ae-9066-7d67155e3217'::uuid, '6554c6f6-c071-5db2-aaaf-282f6ba49ec5'::uuid, 4500, 8952, '99999', '2026-05-11T21:49:18Z'::timestamptz),
('e41744d8-c024-52cb-aaff-e415fe84905a'::uuid, NULL::uuid, 4505, 1974, 'Ustaad gormee la qoraaa project challenge?', '2022-07-13T11:50:39Z'::timestamptz),
('7b12253d-2697-594e-bc6b-695ba428e234'::uuid, NULL::uuid, 4505, 4708, 'Ustaad mar hadi la sheegey Risk waa in la sheega Risk Mitigation. Halkaan kuma sheegin  adiga', '2023-03-21T19:04:12Z'::timestamptz),
('76de5c59-e7f4-5f3a-91fe-24e771e7468d'::uuid, NULL::uuid, 4509, 5598, 'Indicators/ measurement
* Reduction the rate of illiteracy,
* Enhance the percent of students going in the schools after implementation of this project.', '2023-06-30T18:19:12Z'::timestamptz),
('df65f654-132b-5e8b-b3e6-efba7d9eef01'::uuid, NULL::uuid, 4513, 6515, 'casharkaan iyadoo macalinka sharxaayo ayuu dhamaaday waxaa filaa in wax ka qaldameen ustaad', '2024-06-14T19:18:33Z'::timestamptz),
('02242b67-c1b4-5258-802a-24d206faedb8'::uuid, 'df65f654-132b-5e8b-b3e6-efba7d9eef01'::uuid, 4513, 1, 'Mudane dib ayaan u fiirineynaaa insha alalh howshada si wado mahadsanid', '2024-06-15T08:12:28Z'::timestamptz),
('18c10f48-0ed0-5a6c-9a98-5adeb3ee2ef5'::uuid, 'df65f654-132b-5e8b-b3e6-efba7d9eef01'::uuid, 4513, 6600, 'casharkaan iyadoo macalinka sharxaayo ayuu dhamaaday waxaa filaa in wax ka dhiman yihiin ustaad', '2026-02-11T03:26:05Z'::timestamptz),
('af96f7b8-c304-5854-b8ce-6d6ea269741b'::uuid, NULL::uuid, 4523, 6358, 'Dhaamtood isku si miyaa loo qoraaa mise way kala duwanyihiin', '2025-01-27T20:23:12Z'::timestamptz),
('f1067abf-3610-5a08-b275-43b03f7069ea'::uuid, NULL::uuid, 4524, 5575, 'Std Casharkaan 
Casharka xiga ma wuxuu ku xiranyahy su''aalaha in laga jawaabo', '2023-06-29T08:36:32Z'::timestamptz),
('936b4194-348f-500f-9b9d-66b54967a7f6'::uuid, 'f1067abf-3610-5a08-b275-43b03f7069ea'::uuid, 4524, 3, 'Haaa adigoo Quz-ka ku baasin ma Gudbi kartid 


Hadaba cashirada hore si quman u daawo si aad u baasto quizka', '2023-07-01T07:50:48Z'::timestamptz),
('7980264c-9f85-5161-a698-486a2f8e0172'::uuid, NULL::uuid, 4536, 4886, 'I am very delighted to fully finish this course , Thanks  lecturer Yasin and Laamab team.', '2023-03-24T07:30:08Z'::timestamptz),
('dd97e99f-8251-5e02-a401-814f5765f5c3'::uuid, NULL::uuid, 6069, 3312, 'runtii masha allah, casharka aad baa loo soo diyaariyay waan runtii qaab lafahmi karo sharxaad ahaan aad buu umahadsanyahay ustaad ali nuur mohamed ali.
iyo banadir research, mahadsanidiin', '2023-01-22T07:43:25Z'::timestamptz),
('18cfe033-cc83-5e9f-8d0f-9ff59d4c9038'::uuid, NULL::uuid, 6069, 2018, 'Masha ustaad', '2023-04-13T02:14:16Z'::timestamptz),
('5d35d80f-4943-5ec1-bf1f-bbc77df2174a'::uuid, NULL::uuid, 6069, 5073, 'Ahmed Hussein Ahmed 
Tell=0615753960
I like this course, it''s huge opportunities', '2023-04-13T04:03:40Z'::timestamptz),
('89e443e4-a46c-5ef4-90e9-281cfa5b2619'::uuid, NULL::uuid, 6069, 5329, 'MAHAD-SANADIIN SI HEER SARRE AH AYAA U DIYAARISEN ✌️🤙', '2023-04-13T17:02:45Z'::timestamptz),
('22a1e720-3b6a-5231-b0df-9d192aecf320'::uuid, '18cfe033-cc83-5e9f-8d0f-9ff59d4c9038'::uuid, 6069, 5353, 'MashaAllah macalin Allah ha ku karaameeyo', '2023-05-13T15:44:55Z'::timestamptz),
('31ae7e8e-094d-5844-a046-6f69769748dd'::uuid, NULL::uuid, 6069, 5248, 'Asc ustad lecture shid mayo maxa ku dhacay', '2023-07-18T12:34:26Z'::timestamptz),
('fa05072c-6990-598c-a168-879bde9a57e7'::uuid, NULL::uuid, 6070, 5246, 'Thank you', '2023-04-13T02:50:10Z'::timestamptz),
('46f491ef-a664-52ec-b9f6-19b6f5e1ea00'::uuid, NULL::uuid, 6070, 5353, 'Thanks teacher', '2023-04-14T11:05:51Z'::timestamptz),
('e2d44879-a16d-5b1d-a6bf-7932a9a6e1b9'::uuid, NULL::uuid, 6070, 5398, 'Ustad slide sen ku heli karnaa', '2023-04-14T17:58:05Z'::timestamptz),
('898c5c84-4d0f-58e5-8862-161a9b902eed'::uuid, NULL::uuid, 6070, 5248, 'Ustad lecture ka 3ad wa ugidbi la,ahay', '2023-07-23T16:51:59Z'::timestamptz),
('628dacc6-54ed-57ab-8be6-2fa248b6a27d'::uuid, NULL::uuid, 6079, 5223, 'slides inte ka heli kra ustad', '2023-07-21T12:17:01Z'::timestamptz),
('89fcfb16-c5eb-54cd-a2ca-88cb0a944103'::uuid, '628dacc6-54ed-57ab-8be6-2fa248b6a27d'::uuid, 6079, 3, 'Courseka ku rukuman ku dhufo then too qeybta Resource-ka aad waad degsan kartaaa


Ama Casharka 3aad daawo ee Sidee loo degsaddaaa Resource-ka', '2023-07-31T15:07:59Z'::timestamptz),
('45fae9fe-4f35-520a-af7e-e834d63b0b7c'::uuid, NULL::uuid, 6091, 5269, 'Markii aan casharka dhameysto oo aan ka shaqeeyo quiska  wa iga diiday in aan ugudbo next lesson', '2023-05-13T17:17:58Z'::timestamptz),
('730ce5e8-617d-5f4a-88bf-1527331d8081'::uuid, NULL::uuid, 6094, 9194, 'Thanks', '2025-06-11T08:01:51Z'::timestamptz),
('87d216ba-2bc6-598c-81f3-06593c01b3bb'::uuid, NULL::uuid, 6099, 5353, 'Great lecturer thank you again 🙏', '2023-04-25T10:18:57Z'::timestamptz),
('8d6a7efc-ff49-560e-9245-a2d47708b947'::uuid, NULL::uuid, 6111, 5269, 'Quiz problem?', '2023-06-21T15:43:43Z'::timestamptz),
('8f01cdc8-1a16-5e86-9d32-10bae53bfaca'::uuid, NULL::uuid, 6333, 6898, 'Thanks the teacher Duran for your faithfulness explanation regarding the project management importance.
During our session your fast lecture it is very helpful to me in understanding the project management importance  for example great pyramids,  discovering a  cure of polio, and putting a man on the moon all are projects that were accomplished, upgrading information systems developing sustainable sources of energy.
 
base on the business leader export believe the project management is important  for sustainable economic  growth, constant innovation, develop new product  and services improving both productivity and quality of work 
Provides people powerful set of tool.
The PM are not limited to the private sector the PM importance planning strategy for reducing crime and drug abuse. Project also working in the classroom for example today most universities offer multiple sections of PM  classes.', '2024-09-01T19:30:30Z'::timestamptz),
('2d353638-2ea0-56f2-8f56-a513c29a9d29'::uuid, NULL::uuid, 6333, 7142, 'Oceanography 
Ustd maxaa loola jeedaaa', '2025-03-22T12:07:27Z'::timestamptz),
('957cad64-ff18-5c17-9757-f7509336e026'::uuid, NULL::uuid, 6334, 6898, 'the difference between projects and route in summary is that the project is temporary endeavor, unique  product or service and has starting and end point. the routine or general operations are daily repetitive tasks for example general accounting and customer service.', '2024-09-04T02:01:53Z'::timestamptz),
('a157d94e-029b-5a21-a37b-88b172a64640'::uuid, NULL::uuid, 6337, 5666, 'Masha Allah. Macallin aad baad u mahadsan tahay. Laakiinse halka uu muuqaal-sawireedkaagu saaran yahay ereyo ayuu naga qarinayaan oo ma arki karno.', '2023-07-06T17:13:22Z'::timestamptz),
('4e293ff9-afe4-5f66-b2b7-42adf82129f4'::uuid, NULL::uuid, 6341, 5267, 'I would like more elaboration (legal limits) like examples of Legal Limits?', '2023-04-28T16:24:42Z'::timestamptz),
('bd4f223c-c6cc-5c34-be4f-ae353f388d00'::uuid, NULL::uuid, 6341, 7039, 'It''s very good lessons thanks teacher', '2024-09-13T16:17:20Z'::timestamptz),
('eec95757-db55-58fb-b4cc-383a0da7cbf8'::uuid, NULL::uuid, 6343, 5778, 'Ustaad, can you give extra information about the word WBD .', '2023-09-18T15:11:25Z'::timestamptz),
('f84e6a11-839b-5a7c-bc8e-4c904290818c'::uuid, NULL::uuid, 6350, 5774, 'Halkan cilad ayaa iga shay', '2023-09-27T14:00:56Z'::timestamptz),
('edc2c452-bc3f-5e2f-a091-68395879d588'::uuid, NULL::uuid, 6352, 4630, 'What is difference between project selection and projects?', '2023-02-27T15:23:42Z'::timestamptz),
('d18e802b-79ef-52e4-86c1-45c4dc271606'::uuid, NULL::uuid, 6356, 5774, 'Hhh', '2023-10-03T17:45:01Z'::timestamptz),
('8af96c9c-0b2a-5a1c-a44a-83c68d841cf7'::uuid, NULL::uuid, 6360, 7137, 'Asc-ustaad 
Halkaa objective tree 
Notes kaa mahayno

Section 5 ka notes ku wuxu ku jooga examples ka
 overweight  among young people', '2024-10-13T13:58:50Z'::timestamptz),
('3e3186cd-4460-5b1d-9d9f-31075eef9e9c'::uuid, NULL::uuid, 6365, 6990, 'Best teacher duraan', '2024-10-30T07:20:02Z'::timestamptz),
('723291b6-1bef-565e-a584-e9ef399864b9'::uuid, NULL::uuid, 6381, 6990, '💯👌', '2024-11-17T08:44:53Z'::timestamptz),
('836d2f60-a5ea-5445-b33e-5d18f04ebcdc'::uuid, NULL::uuid, 6384, 6515, 'waxay ahayd inaad project charter sample na tustaaan sidaan theory bis waaye wax aan ka faaidnay malaha', '2024-06-18T15:44:53Z'::timestamptz),
('b3a1229c-cec1-5c71-8d6f-df5e0a09e19a'::uuid, NULL::uuid, 6384, 6515, '33 daqiiqo oo sheeko wax micno maso gudbineeso ardeyga waa inu tusaale loso gudbiyaa', '2024-06-18T15:46:35Z'::timestamptz),
('54173c70-70f8-54da-b63b-df879dbd6f2e'::uuid, NULL::uuid, 6386, 6515, 'real life example sugaayay mesha theory ku heysaa waa ka niyad jabay coursadaan wlh', '2024-06-18T16:04:43Z'::timestamptz),
('dbf7db21-3ff4-5097-9c36-011edfead5f2'::uuid, '54173c70-70f8-54da-b63b-df879dbd6f2e'::uuid, 6386, 1, 'Ustaaad courseka aad rukumatay waa Project management sidaan filaa horey laguugu sheegay inaaney wax practice ah lahayn

Hadaa rabtid inaad practice sameyso courseska leh ayaaad rukuman kartaa insha allah', '2024-06-19T13:43:44Z'::timestamptz),
('f0436f98-bf1b-5b7e-a3dc-21221acc8b40'::uuid, NULL::uuid, 6386, 7037, 'Alx masha Allah can you get me questions and answers project management?', '2024-10-01T14:39:10Z'::timestamptz),
('1a3762fb-68d0-5709-9293-8307d02c1196'::uuid, NULL::uuid, 6399, 6515, 'qoraalo laso copy gareeyay la fasiray coursadaan oo dhan wax tusaale oo real life ama tusaale kuma jiro', '2024-06-18T16:19:02Z'::timestamptz),
('175fca98-e815-5059-9a4f-a8398bd5859b'::uuid, NULL::uuid, 6863, 4764, 'Plse mcalinka Luuqadiisa lama fahmaho iyo sharaxaadisa toona mise Luuqada turjimideeda ku adag', '2023-02-08T22:30:27Z'::timestamptz),
('da545997-6ffb-5377-9b4b-78cb546ca813'::uuid, NULL::uuid, 7537, 5698, 'Thank you ust', '2023-11-26T10:24:36Z'::timestamptz),
('003229fc-6fce-5abb-b1cb-767ee35f6608'::uuid, 'da545997-6ffb-5377-9b4b-78cb546ca813'::uuid, 7537, 5698, 'Thanks', '2023-11-26T10:28:59Z'::timestamptz),
('0fddae92-eac1-5716-b614-6974d6281a4b'::uuid, 'da545997-6ffb-5377-9b4b-78cb546ca813'::uuid, 7537, 5683, 'Thank you Ustad', '2023-11-28T13:37:50Z'::timestamptz),
('e0c74087-0715-53d5-849e-52f4e98b27b8'::uuid, NULL::uuid, 7537, 5963, 'Good', '2023-12-08T16:09:07Z'::timestamptz),
('e643f130-6073-5e8f-bda8-e14039e865fc'::uuid, NULL::uuid, 7537, 5976, 'mahdsanid ustaat xisadeda kuwaad qate intan aadbaa ufhme', '2023-12-09T17:02:53Z'::timestamptz),
('c3a7383b-628d-5a5d-b86d-dc080d1a499f'::uuid, NULL::uuid, 7537, 6002, 'good', '2023-12-16T16:28:31Z'::timestamptz),
('f2e666cb-ded1-556e-95f4-5bd86ec3d280'::uuid, NULL::uuid, 7537, 5741, 'Good', '2023-12-22T15:15:23Z'::timestamptz),
('a6e8eef7-3c17-5265-b84f-1697e7592245'::uuid, NULL::uuid, 7537, 6029, 'Mahadsanid ustaad xiisadii koobad waa qaatay', '2023-12-26T17:52:49Z'::timestamptz),
('5f254d67-b9fb-5409-a890-1e059d8fbf57'::uuid, NULL::uuid, 7537, 6037, 'Excellent, thanks.', '2024-01-02T06:18:47Z'::timestamptz),
('051b673f-7a99-5472-be37-22557d3498db'::uuid, NULL::uuid, 7537, 6059, 'very interesting eng', '2024-01-04T16:56:55Z'::timestamptz),
('b336aa37-b8f7-5d73-a647-929e2928be4c'::uuid, NULL::uuid, 7537, 6079, 'this is very interesting lesson', '2024-01-09T06:46:59Z'::timestamptz),
('e2e1b19e-cff2-51a8-af7e-55168ff68df6'::uuid, NULL::uuid, 7537, 6099, 'Thanks dear lecturer Benadir research and consultant .
The way you offered the lectures is very interesting and attractive.', '2024-01-13T08:57:33Z'::timestamptz),
('1f7cc4eb-50aa-508b-9dd3-22f844ffe6f3'::uuid, NULL::uuid, 7537, 6112, 'Good,  memories', '2024-01-15T06:18:09Z'::timestamptz),
('98721fcf-aab7-50b4-b006-8c58005b4b94'::uuid, NULL::uuid, 7537, 6126, 'Thanks Ustaad', '2024-01-17T09:40:14Z'::timestamptz),
('c83c106a-2e66-541e-bdec-63fc2cf88540'::uuid, NULL::uuid, 7537, 6136, 'Thanks teacher', '2024-01-21T04:34:38Z'::timestamptz),
('220e9af1-c04b-59b2-9524-1007b0ac243c'::uuid, NULL::uuid, 7537, 6138, 'well-done', '2024-01-22T05:09:12Z'::timestamptz),
('046aea6e-d867-54fd-9ed8-b805415e5daf'::uuid, NULL::uuid, 7537, 6100, 'Completed', '2024-01-24T06:00:01Z'::timestamptz),
('3ef526ad-3414-55fd-a07c-d71e73ee6569'::uuid, NULL::uuid, 7537, 6210, 'The role of Audit detection on financial statement errors', '2024-02-19T07:59:16Z'::timestamptz),
('ba7bfb0b-b2cd-5566-b962-b19f60eda5f7'::uuid, NULL::uuid, 7537, 6178, 'Thanks usteedi', '2024-03-01T05:32:24Z'::timestamptz),
('c8f5f593-41b0-5b23-a7c5-721eaffb10ec'::uuid, NULL::uuid, 7537, 6236, 'Thanks ustaadii', '2024-03-11T13:38:14Z'::timestamptz),
('565ab1d5-7526-5912-97de-3f77075b1e57'::uuid, NULL::uuid, 7537, 6230, 'Mahadsanid Ustaad', '2024-03-11T18:37:56Z'::timestamptz),
('0bcece35-0e2a-5d0f-936d-e5f92cecce6a'::uuid, NULL::uuid, 7537, 6264, 'Mahadsanid ustaad', '2024-03-18T15:59:30Z'::timestamptz),
('be9e058d-5682-54da-b9bd-64b696e4dcf5'::uuid, NULL::uuid, 7537, 6318, 'Mahadsanid Ustaadii', '2024-04-08T02:48:25Z'::timestamptz),
('f9725778-de79-5674-865c-02f5008c2e63'::uuid, NULL::uuid, 7537, 6295, 'Thank you teacher', '2024-05-07T11:14:30Z'::timestamptz),
('45b5dad6-c642-5548-8ada-8f3478bb565f'::uuid, NULL::uuid, 7537, 6432, 'Cashirka ugu horeeyo IMA furmaayo', '2024-06-01T21:18:50Z'::timestamptz),
('f1503b01-a9c5-554c-83e8-209ea0f8caab'::uuid, '45b5dad6-c642-5548-8ada-8f3478bb565f'::uuid, 7537, 1, 'walal qeybta caawiaada nagala so xiriir 610887755', '2024-06-02T05:02:51Z'::timestamptz),
('126299e7-b847-503b-8a79-bb10398b1bcb'::uuid, NULL::uuid, 7537, 6437, 'I got it', '2024-06-02T11:40:03Z'::timestamptz),
('3d3bf810-68ec-5e54-b487-c9789b23acc0'::uuid, NULL::uuid, 7537, 6441, 'Good', '2024-06-03T10:26:24Z'::timestamptz),
('bf7509c4-8fde-5860-9124-0ad69832ea48'::uuid, NULL::uuid, 7537, 6466, 'Ustaad cashirka kowad wan dhamystay halkee ka helaa kan ku xiga', '2024-06-07T08:56:13Z'::timestamptz),
('84048b74-91bf-5511-a1f9-d3a7b5cec08c'::uuid, 'bf7509c4-8fde-5860-9124-0ad69832ea48'::uuid, 7537, 1, 'Mark as complete button ku qorantahay raadi muqalka hore', '2024-06-07T09:16:05Z'::timestamptz),
('c28639cf-1dcb-5aa4-b447-a9a20f83eef7'::uuid, NULL::uuid, 7537, 6483, 'Sidee loosii wadayaa casharka ku xiga ka koo waad', '2024-06-08T06:51:18Z'::timestamptz),
('ea3225cb-f168-584c-8143-052ed5784beb'::uuid, NULL::uuid, 7537, 6483, 'Complete pointku mee', '2024-06-08T06:52:33Z'::timestamptz),
('2d6a9245-44e1-5a9d-bdd9-96cfeb445f62'::uuid, NULL::uuid, 7537, 6533, 'Ma ii furmaayo casharka 1aad', '2024-06-15T13:08:22Z'::timestamptz),
('61114a72-e71b-530b-a1d3-578d9d801a03'::uuid, '2d6a9245-44e1-5a9d-bdd9-96cfeb445f62'::uuid, 7537, 1, 'Ustaad waa inaad Mark as Complete dhahdo muqal walba marka ka bogato', '2024-06-17T06:52:39Z'::timestamptz),
('39b482fd-4cfa-5ad2-ad77-8e4c84a8de6a'::uuid, NULL::uuid, 7537, 6496, 'casharka labaad iima furmayo kii koobaadna waan daawaday dhawr jeer.', '2024-06-17T13:56:44Z'::timestamptz),
('78d12cbe-e83e-54fc-91c7-a09d0a48d395'::uuid, 'f9725778-de79-5674-865c-02f5008c2e63'::uuid, 7537, 6448, 'mahadsanid', '2024-07-03T05:51:36Z'::timestamptz),
('c7080f52-43f1-56ab-97cc-862c2f625b14'::uuid, NULL::uuid, 7537, 6209, 'Ustaad topic supervisor ka ayaa ii dooray markaas kadib maxa ila gudboon inaan hawsha ka bilaabo', '2024-07-07T08:45:26Z'::timestamptz),
('9aba72c5-e5e9-5d24-b891-b84aa5b58eec'::uuid, NULL::uuid, 7537, 6209, 'Ustaad su aasha mar walbo aan isweydiiyo ayaa ah kuliyadaha kala duwan sida engineering medicine iyo businesska isku si miyey buuga u diyaariyaan iv iyo dv miyaa lagu saleeya', '2024-07-07T08:47:48Z'::timestamptz),
('967799a1-6814-5f15-9bff-886a85d5b55b'::uuid, NULL::uuid, 7537, 6632, 'very good', '2024-07-08T14:06:50Z'::timestamptz),
('26554758-12e8-5bd3-8b35-b0f5fbfb990f'::uuid, NULL::uuid, 7537, 6628, 'This lecture is very important', '2024-07-08T18:11:09Z'::timestamptz),
('8347fb74-2c49-57be-b61a-b0d483c010fd'::uuid, '9aba72c5-e5e9-5d24-b891-b84aa5b58eec'::uuid, 7537, 6628, 'Waw mohamed thanks', '2024-07-08T18:12:48Z'::timestamptz),
('ec1034bf-bbc8-5051-9490-11595eac44f1'::uuid, NULL::uuid, 7537, 6531, 'Verry important lesson', '2024-07-15T06:40:20Z'::timestamptz),
('383e2b4f-960e-5ef2-b7a7-03023427164e'::uuid, NULL::uuid, 7537, 6467, 'good', '2024-07-22T07:23:59Z'::timestamptz),
('8e48fe62-c398-5f1a-bae3-b8edf621090b'::uuid, NULL::uuid, 7537, 6684, 'aad iyo aad ayaad umahadsantahy macailn in my first lecture aan qaato hada weeye waxa aan kafahmay in shantan la aanteed hadanad fahmin anad bilaakin research by practice i1. in aad mawduca aada dooranaysa uu leeyahay depedent and indepedent variable oo kale ah   problem aad doonayso in aad raadiso maxaa keenaya ama sababaya in aad dhibaatada jirta ee aad aragto in uu gap jiro sidee loo xalin karaa 2.   in mawduuca aad baadhaysaa uu yahay mid muhiim ag adiga oo adeegsanaya sida importance , significance , the role iyo wxii lamida 3.  in ay jiraan meelelyayaal ama isku xidhayaal sida in , on, of , among , at etc,   lastly aad hesho halkee wax ka qoraysaa spefic area thanks maclin  your persuided for this session', '2024-07-24T11:33:43Z'::timestamptz),
('1d852455-76e0-5793-8c3b-bc85738ba5b1'::uuid, NULL::uuid, 7537, 4955, 'Thanks, dear teacher I understand well', '2024-07-25T18:42:53Z'::timestamptz),
('19038388-1e09-567e-b52b-9a5f32ce4ea9'::uuid, NULL::uuid, 7537, 6718, 'Thanks Teacher', '2024-08-02T11:55:41Z'::timestamptz),
('5cb0a8dc-cda3-517c-91f3-902142c16bba'::uuid, NULL::uuid, 7537, 6719, 'Thanks teacher', '2024-08-04T02:56:24Z'::timestamptz),
('f1d9ac48-5292-5e52-ae63-18ba44581ba6'::uuid, NULL::uuid, 7537, 6743, 'Thnks teacher', '2024-08-07T04:36:17Z'::timestamptz),
('b7017eaf-9826-5161-a1ab-9eee3fb081d9'::uuid, NULL::uuid, 7537, 6764, 'Thanks, amazing on start.', '2024-08-11T15:13:26Z'::timestamptz),
('0ea77200-f10a-54c8-ac6d-e0e23816be03'::uuid, NULL::uuid, 7537, 6764, 'Thank', '2024-08-11T15:13:45Z'::timestamptz),
('a7974ea6-85c6-5076-9b74-f9b2d799f7e9'::uuid, NULL::uuid, 7537, 6756, 'thanks', '2024-08-19T23:21:35Z'::timestamptz),
('f5f5b2c0-b2b0-5976-9231-fdedd95873a8'::uuid, NULL::uuid, 7537, 6886, 'Thanks teacher', '2024-08-27T01:36:33Z'::timestamptz),
('c9e6c506-5cbc-5050-8130-e8cddcdd8531'::uuid, NULL::uuid, 7537, 7044, 'Thank teacher', '2024-09-10T12:27:14Z'::timestamptz),
('888931a7-1516-5316-a136-723c104a1c28'::uuid, NULL::uuid, 7537, 7065, 'Thank you so much', '2024-10-03T20:16:39Z'::timestamptz),
('095341a1-fe08-5bff-b234-9e9b557e7ed3'::uuid, NULL::uuid, 7537, 7159, 'Thanks teacher', '2024-10-04T13:58:37Z'::timestamptz),
('fbd8002f-c5d0-5336-91f7-2f011c61cb3f'::uuid, NULL::uuid, 7537, 7160, 'Thaanks dear teacher', '2024-10-04T17:32:31Z'::timestamptz),
('08c18abc-0f66-5c0a-91fd-2d06a273b73f'::uuid, NULL::uuid, 7537, 5588, 'Thanks', '2024-10-07T18:45:39Z'::timestamptz),
('94ec334a-5f58-5824-91e7-80aec17b4f36'::uuid, NULL::uuid, 7537, 7192, 'Thanks teacher', '2024-10-08T08:51:51Z'::timestamptz),
('e3e6b73a-26b2-51a4-a14b-17a69cdad324'::uuid, NULL::uuid, 7537, 7205, 'Thanks teacher', '2024-10-09T09:42:28Z'::timestamptz),
('4371b6d1-9435-5c15-93f0-c3986a722f48'::uuid, NULL::uuid, 7537, 7239, 'Compeled', '2024-10-14T07:11:20Z'::timestamptz),
('027ebfa7-fc4f-576e-b2ab-634f74dddac8'::uuid, NULL::uuid, 7537, 7255, 'M.Allah', '2024-10-15T14:50:30Z'::timestamptz),
('3caf97b1-8a7f-56f5-a8ea-10d701ddcbca'::uuid, NULL::uuid, 7537, 7284, 'Thanks', '2024-10-23T14:45:21Z'::timestamptz),
('a53d0880-8964-5017-b669-721446d8e0ff'::uuid, NULL::uuid, 7537, 7341, 'Thanks', '2024-11-03T09:45:46Z'::timestamptz),
('fe4cf4fe-e961-519d-8c23-4636cef23c4e'::uuid, NULL::uuid, 7537, 7569, 'Thanks', '2024-11-09T14:16:25Z'::timestamptz),
('38fc70dc-5f49-57e2-ad26-7cf8a9bffe63'::uuid, NULL::uuid, 7537, 8391, 'tnx ustad', '2024-12-01T08:06:05Z'::timestamptz),
('2735bdfd-e227-56d3-a443-0023d3be0b02'::uuid, NULL::uuid, 7537, 8394, 'Thnks mclin', '2024-12-01T18:01:38Z'::timestamptz),
('ca83054e-f460-5f61-9871-09873aa09c94'::uuid, NULL::uuid, 7537, 8441, 'Thanks teacher', '2024-12-05T11:17:31Z'::timestamptz),
('b66be8b0-40f1-538c-8f89-27830368c79c'::uuid, 'e3e6b73a-26b2-51a4-a14b-17a69cdad324'::uuid, 7537, 8423, 'Thanks', '2024-12-10T14:52:40Z'::timestamptz),
('6e8a4d35-d698-5e76-8c8b-26dee48fcc69'::uuid, NULL::uuid, 7537, 8524, 'Asc teacher', '2024-12-12T10:44:54Z'::timestamptz),
('3b83d066-02b0-5b17-a926-8aea7780539b'::uuid, NULL::uuid, 7537, 8524, 'Thanks teacher for your give this opportunity', '2024-12-12T11:08:12Z'::timestamptz),
('a924d5ac-0a43-54b0-818f-992097904a99'::uuid, NULL::uuid, 7537, 8403, 'Thanks teacher', '2024-12-16T15:50:41Z'::timestamptz),
('8ab4a7cc-5ee3-5aa7-b673-59e7370759b2'::uuid, NULL::uuid, 7537, 8629, 'thanks teacher', '2024-12-28T12:32:10Z'::timestamptz),
('788d313f-a638-5781-b4a7-b51008ac3386'::uuid, NULL::uuid, 7537, 8446, 'Thanks teacher', '2025-01-02T11:36:17Z'::timestamptz),
('9e0fcbc7-a2fc-56ed-b584-539987dbbac1'::uuid, NULL::uuid, 7537, 8736, 'Thanks teacher', '2025-01-10T18:16:06Z'::timestamptz),
('8069f8ab-85d6-504e-aa6a-92cf4955314e'::uuid, NULL::uuid, 7537, 9063, 'masha alah ustad', '2025-02-26T08:06:17Z'::timestamptz),
('c78e673d-5f1c-52ac-8daa-cf71ad8b336b'::uuid, NULL::uuid, 7537, 9140, 'good', '2025-03-04T13:26:54Z'::timestamptz),
('f6284867-d943-5e50-9a6c-00b5e1d548ef'::uuid, NULL::uuid, 7537, 9129, 'Well prepared', '2025-03-08T07:50:05Z'::timestamptz),
('266525e8-005a-51e1-afb8-1574d7ab0c46'::uuid, NULL::uuid, 7537, 9196, 'Good', '2025-03-09T15:01:36Z'::timestamptz),
('131ceff2-b541-56cf-8256-b03fca57858f'::uuid, NULL::uuid, 7537, 9196, 'Good', '2025-03-10T14:50:29Z'::timestamptz),
('f57f4a75-0985-5f81-8460-b0d2e8f03f57'::uuid, NULL::uuid, 7537, 9196, 'H', '2025-03-10T14:51:00Z'::timestamptz),
('d8102fd3-97fc-56c3-b5ba-c9cf26a01cbf'::uuid, 'f57f4a75-0985-5f81-8460-b0d2e8f03f57'::uuid, 7537, 9231, 'H', '2025-03-13T07:14:06Z'::timestamptz),
('ef7b712a-3303-5611-8d28-4591a81b898b'::uuid, NULL::uuid, 7537, 9217, 'Good', '2025-03-23T07:33:24Z'::timestamptz),
('cfe69af5-f4b0-53b1-b77c-f9cbd7466399'::uuid, NULL::uuid, 7537, 9129, 'Well and good teacher', '2025-04-01T11:59:49Z'::timestamptz),
('793b66e1-d0bc-515e-8a89-369142dab229'::uuid, NULL::uuid, 7537, 9714, 'Ok', '2025-05-17T08:06:22Z'::timestamptz),
('83e76487-2b3d-5520-9dea-c21bbbf895e7'::uuid, NULL::uuid, 7537, 5626, 'Eng. Walan wal mahadsanid.', '2025-06-03T04:59:21Z'::timestamptz),
('ba15a47e-ecb2-5ac5-9545-a6eb08efdf9f'::uuid, NULL::uuid, 7537, 9841, 'Eng waxan rajaynaa inaan kaa faaiidi doono insha allah', '2025-06-05T12:29:51Z'::timestamptz),
('c13bc1ac-60ed-5a12-a2a1-0925ac22161e'::uuid, NULL::uuid, 7537, 9842, 'Thanks', '2025-06-05T14:13:29Z'::timestamptz),
('51cd55c9-e2c6-5d0a-a1b4-719032d3c1d9'::uuid, NULL::uuid, 7537, 9832, 'Eng waxaan filaa in Aan waxbadan kaafaaida doona', '2025-06-05T15:18:51Z'::timestamptz),
('5eee8fbd-3eac-5435-9645-414e5b7f872e'::uuid, NULL::uuid, 7537, 9832, 'Thanks', '2025-06-07T17:58:57Z'::timestamptz),
('2db5cf8d-dd26-511e-8ba4-8f3d4db22478'::uuid, NULL::uuid, 7537, 9858, 'Thanks', '2025-06-23T17:19:43Z'::timestamptz),
('0951c19b-bea4-5ad7-804c-4964fc19aeec'::uuid, NULL::uuid, 7537, 10065, 'Thanks eng', '2025-06-28T17:49:01Z'::timestamptz),
('4a3ba648-a5c0-5142-9070-847961319d73'::uuid, NULL::uuid, 7537, 10325, 'thanks eng', '2025-07-27T08:32:33Z'::timestamptz),
('bae540e2-e9c7-5f24-ab7b-f42703b73dfe'::uuid, NULL::uuid, 7537, 6149, 'Thanks eng', '2025-08-08T14:31:40Z'::timestamptz),
('6b740d23-c795-5410-9c99-d86edddea997'::uuid, NULL::uuid, 7537, 11026, 'Thanks eng', '2025-10-02T16:16:12Z'::timestamptz),
('49b35cb3-fd95-5603-93c7-cad8ed6c3491'::uuid, NULL::uuid, 7537, 11194, 'Thanks Eng', '2025-10-14T15:31:25Z'::timestamptz),
('e1256c31-ba37-5e3d-8112-45a84bf1be48'::uuid, NULL::uuid, 7537, 11708, 'i finished', '2026-03-01T14:10:09Z'::timestamptz),
('ae222a1d-bb98-5f76-a584-1380c6a1b7ff'::uuid, NULL::uuid, 7537, 11708, 'maxa i haysta wuxuu igu celcelinayaa 5 elements', '2026-03-01T14:10:55Z'::timestamptz),
('bdddb89d-109e-55ee-8373-d9c9006b510d'::uuid, NULL::uuid, 7537, 8699, 'Masha allaah', '2026-05-25T07:46:40Z'::timestamptz),
('fa23daf0-95e4-5113-9b2f-8c985f9fbace'::uuid, NULL::uuid, 7538, 4618, 'Dhibaato ba’an ku qabaa daawashada😢', '2023-01-02T18:30:15Z'::timestamptz),
('ebf7a3ae-38b3-529d-aec0-a8e36683ee9b'::uuid, NULL::uuid, 7538, 5402, 'international course ka dhiga oo ka baxa local area', '2023-04-24T00:00:16Z'::timestamptz),
('cb24674f-2495-55b5-a701-7bd01de46aa9'::uuid, 'fa23daf0-95e4-5113-9b2f-8c985f9fbace'::uuid, 7538, 5865, 'Anemia DV
Pregnancy IV', '2023-11-27T08:33:35Z'::timestamptz),
('a3157ebe-5d47-5a65-8748-47fb0619f88a'::uuid, NULL::uuid, 7538, 5865, 'Anemia    DV 
Pregnancy  IV', '2023-11-27T08:40:58Z'::timestamptz),
('d7815cb4-3428-50d6-b8f9-ea463c6ac6a5'::uuid, 'a3157ebe-5d47-5a65-8748-47fb0619f88a'::uuid, 7538, 5698, 'Thanks', '2023-12-06T09:55:06Z'::timestamptz),
('029883f1-6c90-5576-9bbc-11034ca3852d'::uuid, NULL::uuid, 7538, 5698, 'Thanks', '2023-12-06T09:55:34Z'::timestamptz),
('da550704-da8f-5318-84ef-7651fb9d42ec'::uuid, NULL::uuid, 7538, 5698, 'Thanks', '2023-12-06T09:57:04Z'::timestamptz),
('144d841b-53d7-561d-8ace-6c559fbf7d69'::uuid, 'da550704-da8f-5318-84ef-7651fb9d42ec'::uuid, 7538, 5698, 'Thanks', '2023-12-06T09:57:26Z'::timestamptz),
('c19a3f78-6170-5c57-9e23-71c889fb63bc'::uuid, '029883f1-6c90-5576-9bbc-11034ca3852d'::uuid, 7538, 5698, 'Thanks', '2023-12-06T09:57:28Z'::timestamptz),
('140acdc4-feae-5226-870a-682434dd1080'::uuid, NULL::uuid, 7538, 5698, 'Good', '2023-12-06T09:59:50Z'::timestamptz),
('c60cc33d-0d96-546b-b49f-548233e1098a'::uuid, '140acdc4-feae-5226-870a-682434dd1080'::uuid, 7538, 5698, 'Good', '2023-12-06T09:59:56Z'::timestamptz),
('e25bdc40-de51-52fc-b590-3eb9b7777306'::uuid, 'da550704-da8f-5318-84ef-7651fb9d42ec'::uuid, 7538, 5698, 'Good', '2023-12-06T10:00:38Z'::timestamptz),
('058ae0f6-8778-572b-a3a1-89ddac413da5'::uuid, '029883f1-6c90-5576-9bbc-11034ca3852d'::uuid, 7538, 5698, 'Good', '2023-12-06T10:00:49Z'::timestamptz),
('06e28660-754e-5157-b156-8852af831dad'::uuid, NULL::uuid, 7538, 5963, 'Asc', '2023-12-06T20:03:08Z'::timestamptz),
('e32ff8f6-ebd9-5ace-896d-ac775fc42724'::uuid, NULL::uuid, 7538, 5995, 'Thanks', '2023-12-15T08:42:19Z'::timestamptz),
('185148b9-9d6b-5dc0-b099-4be6a1902762'::uuid, NULL::uuid, 7538, 6000, 'thanks a lot our teacher how you build up my understand', '2023-12-16T18:45:46Z'::timestamptz),
('b9c0f9d6-7306-5786-8a2b-407dc21915bf'::uuid, NULL::uuid, 7538, 6029, 'Anemia ayaa IV AH
HALKA PREGNANCY UU YAHAY DV', '2023-12-27T03:04:19Z'::timestamptz),
('0af3ea8a-da63-5842-af12-3ee662788722'::uuid, NULL::uuid, 7538, 6029, 'Thanks ustaad waa fahmay si wanagsan', '2023-12-27T03:06:30Z'::timestamptz),
('e8b95c3e-a094-509c-8cd1-8100d5b50f17'::uuid, NULL::uuid, 7538, 6024, 'Mahadsanid ustat', '2023-12-29T03:41:29Z'::timestamptz),
('1e9c2679-df94-50a4-9d66-5a648256e5d5'::uuid, NULL::uuid, 7538, 6037, 'Thank you', '2023-12-30T18:01:29Z'::timestamptz),
('46e55a8a-1854-5269-be9b-56610d982be7'::uuid, NULL::uuid, 7538, 6059, 'IV is factors and DV is anemia in pregnancy', '2024-01-04T17:30:17Z'::timestamptz),
('be59050f-6be3-5360-ace9-2c4aff3d6d2f'::uuid, NULL::uuid, 7538, 6133, 'Mahadsanid ustaad', '2024-01-18T12:44:12Z'::timestamptz),
('0b3adf27-85a1-55b2-9ffa-ac8e49b3d1a7'::uuid, NULL::uuid, 7538, 6133, 'IV factors, DV anemia', '2024-01-18T19:49:28Z'::timestamptz),
('4cf60288-c883-5fb7-af6b-dd1886369842'::uuid, NULL::uuid, 7538, 6139, 'Masha allaha waxbadan ayaan fahmay mahadsanidiin', '2024-01-21T18:13:02Z'::timestamptz),
('669ed872-8773-5da8-885a-44b5cd9ecb88'::uuid, NULL::uuid, 7538, 6177, 'm.a si fcn aan u fahmay', '2024-01-31T18:15:29Z'::timestamptz),
('c61fd3a2-ee09-515b-b3b1-bcd70514b10b'::uuid, NULL::uuid, 7538, 5870, 'Anemia is dv and pregnancy attending is iv', '2024-02-17T14:20:57Z'::timestamptz),
('ff39bde8-355a-5947-975d-448feab65d10'::uuid, NULL::uuid, 7538, 6227, 'thanks', '2024-03-05T18:55:59Z'::timestamptz),
('28956ebb-5321-5063-a078-e7466d4434dc'::uuid, 'be59050f-6be3-5360-ace9-2c4aff3d6d2f'::uuid, 7538, 6230, 'Mahadsanid ustaad', '2024-03-11T19:25:51Z'::timestamptz),
('025bd98f-d29b-52ec-a5ff-99528ac963d8'::uuid, NULL::uuid, 7538, 6277, 'Thanks', '2024-03-25T05:16:51Z'::timestamptz),
('25ae42cd-1668-509d-a807-1ace73815197'::uuid, NULL::uuid, 7538, 6285, 'factors of anemia  {IV} pregnancy attending {DV}', '2024-03-29T08:31:50Z'::timestamptz),
('8e4794d0-8e8c-5f98-baae-4311368afa6f'::uuid, NULL::uuid, 7538, 6282, 'IV: RISK FACTORS  , DV: ANEMIA', '2024-04-01T08:34:41Z'::timestamptz),
('943a5537-7027-50ec-b159-55d4a94b3d36'::uuid, NULL::uuid, 7538, 6299, 'Mahadsanid istaad', '2024-04-05T11:53:46Z'::timestamptz),
('1a5d8b79-14ca-589f-acb2-76396e55cd59'::uuid, NULL::uuid, 7538, 6324, 'IV', '2024-04-15T14:21:24Z'::timestamptz),
('74e256f5-1dd6-517b-980c-10cee54dda15'::uuid, NULL::uuid, 7538, 4894, 'Risk factors = IV
Anemia= DV', '2024-04-29T00:07:11Z'::timestamptz),
('d0767939-e417-51f3-ad65-1067aa506f91'::uuid, NULL::uuid, 7538, 5868, 'Risk factors of anemia =IV, among pregnancy=DV', '2024-05-15T15:52:17Z'::timestamptz),
('ade72684-f18f-5488-97b8-fb5843169f64'::uuid, NULL::uuid, 7538, 6432, 'factor of anemia is IV, pregnancy is also DV, risk is the key words which also negative, of among at is also prposition while somali national university is the specific area', '2024-06-02T07:04:27Z'::timestamptz),
('9464fe72-434f-5bfe-ba9d-3e364f415ec5'::uuid, NULL::uuid, 7538, 4834, 'Iv = Anemia 
Dv = pregnancy attending

Rusk factor = Keyword
At &amp; Among = prepositions
Unit of analysis = benadir hospital', '2024-06-12T09:15:16Z'::timestamptz),
('2ea4f825-cb7c-5671-bf83-c2facc275dc5'::uuid, '9464fe72-434f-5bfe-ba9d-3e364f415ec5'::uuid, 7538, 6555, 'That is right', '2024-06-19T09:06:39Z'::timestamptz),
('646ec008-27dd-5fdb-be2d-2ce71f9dd62f'::uuid, NULL::uuid, 7538, 6555, 'Iv anemia dv pregnancy attending keyword risk foctors. conjunction of among at .case study or specific area Mogadishu Somalia', '2024-06-19T09:10:13Z'::timestamptz),
('8e21cda8-f4ce-536b-848c-37a6f60ff633'::uuid, NULL::uuid, 7538, 6534, 'examples ka cinwanada wxa kadhiman dhanka beeraha', '2024-06-20T15:40:32Z'::timestamptz),
('a1402a06-ceaa-5af7-931d-bec15ab4236c'::uuid, NULL::uuid, 7538, 6209, 'Ustaad cinwaan ayuu macalinka supervisor ka jaamada isiiyey mana lahan mesha study ga ka qabsoomeyso maxaa ila gudboon oo aan sameeya mawduuca la iisoo dooray waa Reducing Fault losses in power distribution Transformers of the Mogadishu city', '2024-07-07T08:58:04Z'::timestamptz),
('ac0fa4ec-228a-5a71-8d8e-a82ca9d7b0aa'::uuid, NULL::uuid, 7538, 6209, 'Mawduuca aan studyiga ka sameyn rabo waxa uu shabahaa mawduuc an exampleska ku arkay oo ah

risk factors of anemia among pregnancy attending at Banadir Hospital Mogadishu Somalia. 

Kaan study studyga kasameynaayo waa    

Reducing fault losses in power distribution Transformers of the Mogadishu City 

Iv waxan u arka iney tahy fault losses 

Dv waxan u arkaa iney tahay power distribution Transformers Transformers 

Prepositions  ka waxan u arka iney tahy 
In iyo of 

Key word ka waa Reducing 

Area of studygeyga waxan u arka Mogadishu City lkn waa general la iima cayimin sida examples ka aan ku arkay Banaadir Hospital Aya laga sii diyaarinaya marka mawduuc balaaran oo Mogadishu dhan kusaabsan all shirkadaha korontada Mogadishu ayaan study kusameyna', '2024-07-07T09:20:34Z'::timestamptz),
('060fd35a-e76f-570e-b1ee-3f5a6d1dc85e'::uuid, NULL::uuid, 7538, 6306, 'Risk Factors: Iv
Pregnancy Attending: Dv', '2024-07-15T15:33:17Z'::timestamptz),
('bc47a6c0-92cd-5e76-a0d8-f9ce30961d05'::uuid, NULL::uuid, 7538, 6684, 'the importance computerized accounting  IV
financial performance DV', '2024-07-24T11:59:51Z'::timestamptz),
('3c1a84b1-ee01-5270-ab55-5e3450fd8190'::uuid, 'bc47a6c0-92cd-5e76-a0d8-f9ce30961d05'::uuid, 7538, 6684, 'risk factor of anemia is IV  waayo anemia iska keed is kama timaado ilaa helo shaygi keenayay ama sabayey taas oo ah sida iminka ka muuqata title  in pregnancy uu no qonayo DV  marka pregnancy hadii meesh yimaado waa in keenan waxyaabo badan  sida tahay oo kale risk factor anemia onether example we add gestional diabetes  hadaan hello cause waa in keenaa effect', '2024-07-24T12:12:46Z'::timestamptz),
('dcedacde-fc26-506c-a301-01bb9ad7023b'::uuid, NULL::uuid, 7538, 6684, 'at the end this session i have understood many thing according how to build or create your topic or title so the most important is you have to apply as mention the previous session we did as theory and this one we applied by practical for  example you have take your independent variable  and use preposition , dependent variable and gain preposition and lastly take your specific area you can the time you did the research book simply we concluding here .     for example i add my topic or title is  risk factors of malnutrition among under five children at Banadir hospital , Somalia.', '2024-07-24T12:27:40Z'::timestamptz),
('1b2abfbc-ae96-5784-b530-01f4e2489c5e'::uuid, '646ec008-27dd-5fdb-be2d-2ce71f9dd62f'::uuid, 7538, 6662, 'INDEPENSENT VARIABLE OF THIS TOPIC IS ( THOSE FACTORS) AND DEOENSENT VARIABLE ( ANEMIA AMONG PREGNANCY)', '2024-07-25T04:06:21Z'::timestamptz),
('1c090028-13d1-5090-88aa-6e243e688a10'::uuid, NULL::uuid, 7538, 6743, 'Risk factors are iv
Anemia among pregnancy those are Dv', '2024-08-07T09:56:14Z'::timestamptz),
('e0666094-6623-5549-aca5-368f88ad438a'::uuid, NULL::uuid, 7538, 6764, 'Well understood', '2024-08-12T11:11:56Z'::timestamptz),
('6cb2ba62-5d2d-581e-ab8d-e2ac1c56ddd3'::uuid, '1c090028-13d1-5090-88aa-6e243e688a10'::uuid, 7538, 6443, 'Yep, this is the correct one', '2024-08-12T15:02:04Z'::timestamptz),
('3019639b-13ff-51eb-9f16-000c2a9fdc8e'::uuid, NULL::uuid, 7538, 6853, 'undrestood.', '2024-09-06T07:03:02Z'::timestamptz),
('a71f77ba-30dd-5b45-ad7a-ce36f8ec8992'::uuid, NULL::uuid, 7538, 6944, 'undrestood', '2024-09-09T09:03:30Z'::timestamptz),
('7b1ed34d-dcb2-5d97-ba83-3fe1856e2c0c'::uuid, NULL::uuid, 7538, 7044, 'factor of female gap Iv and computer ,engineering dv', '2024-09-10T18:22:15Z'::timestamptz),
('85824758-b2cc-5b3a-8902-b88f224ea339'::uuid, '7b1ed34d-dcb2-5d97-ba83-3fe1856e2c0c'::uuid, 7538, 7192, 'Factores IV  Femal Gap DV', '2024-10-08T09:31:38Z'::timestamptz),
('909ed975-3ea5-52e1-8671-5d37d8660a01'::uuid, NULL::uuid, 7538, 7192, 'Well understood', '2024-10-08T09:31:54Z'::timestamptz),
('8e04fc55-e701-5a71-8a81-79e857880058'::uuid, NULL::uuid, 7538, 7205, 'Well done', '2024-10-09T10:51:01Z'::timestamptz),
('7adf72ac-d457-5ffc-bd6f-78eda50af638'::uuid, NULL::uuid, 7538, 7664, 'Risk factor of Anemia =IV    pregnancy attending at Banadir hospital =Dv', '2024-11-11T14:46:40Z'::timestamptz),
('184f10ee-04e3-5811-8519-2ba2d0d256fa'::uuid, NULL::uuid, 7538, 8391, 'mahadsanid teacher', '2024-12-01T13:54:58Z'::timestamptz),
('2e84f43d-fa87-5f9d-94bb-1242a8706d46'::uuid, NULL::uuid, 7538, 8441, 'Thanks a lot teacher', '2024-12-05T11:46:28Z'::timestamptz),
('20003bd9-2d44-55c1-9986-c931d23d3932'::uuid, NULL::uuid, 7538, 8629, 'risk factors iv
anemia dv', '2024-12-28T14:07:27Z'::timestamptz),
('c53a555c-9094-52ea-8fb5-97535bf20753'::uuid, NULL::uuid, 7538, 8650, 'IV: Risk Factors of Anemia.  Dv: Pregnancy Attending.', '2024-12-31T12:28:44Z'::timestamptz),
('438d6353-56e7-56bc-9245-29ef85aee457'::uuid, NULL::uuid, 7538, 8650, 'ustaad mahadsnid sida wanagsan aad inoo fahansiisay Eng Walaanwal', '2024-12-31T12:33:03Z'::timestamptz),
('aa733b88-4a89-5896-bb83-8fb3843c7df0'::uuid, NULL::uuid, 7538, 6637, 'risk factors (IV), Anemia among pregnancy  (DV)', '2025-01-07T19:04:11Z'::timestamptz),
('abbb8e67-a2a4-5412-8754-71fb3d9f0432'::uuid, NULL::uuid, 7538, 8482, 'Well Understood', '2025-01-11T18:34:32Z'::timestamptz),
('750ef8f3-4bbb-598c-bd13-2f38dec6e82f'::uuid, NULL::uuid, 7538, 8660, 'In my opinion is my DV: Pregnancy, IV: Risk factors of Anemia', '2025-01-14T07:58:36Z'::timestamptz),
('cd18435c-deda-5083-bb36-4083eea68f0c'::uuid, NULL::uuid, 7538, 4955, 'Factor of female is Dv while engineering is Iv', '2025-01-17T16:36:05Z'::timestamptz),
('e085232c-75c9-5935-b91c-6aef045a0c1b'::uuid, NULL::uuid, 7538, 7108, 'Risk factors  waa iv   anemia waa dv', '2025-02-10T08:29:38Z'::timestamptz),
('ab3a9baa-d649-53d0-b606-b2202c9aa29c'::uuid, 'aa733b88-4a89-5896-bb83-8fb3843c7df0'::uuid, 7538, 7108, 'langenow  waa kugu  raacay  inkastoo aan jawab  kale baxshay', '2025-02-10T08:34:06Z'::timestamptz),
('de4697f2-4b7e-5de8-bd0e-9c13ba71d0f0'::uuid, NULL::uuid, 7538, 8989, 'ASC: Risk factors (independent variable).
anemia (dependent variable)', '2025-02-10T14:00:49Z'::timestamptz),
('49321ab5-8f76-5151-a11e-43dbf34cdb6c'::uuid, NULL::uuid, 7538, 9140, 'Anemia is a IV and pregnancy attending is DV', '2025-03-04T13:42:52Z'::timestamptz),
('67bd7903-c89d-51df-801e-5138a8a55812'::uuid, NULL::uuid, 7538, 9169, 'thanks Teacher;  Risk factor IV  (cause)  Anemia DV (effect).', '2025-03-07T13:04:45Z'::timestamptz),
('8bcd40f5-287f-576d-8407-a585f3e35347'::uuid, NULL::uuid, 7538, 9199, '"Anemia" ayaan Iv u qaatay "Pregnancy attending" Dv ayaan u qaatay 🤣', '2025-05-27T09:23:26Z'::timestamptz),
('03dc3c66-9c6e-50da-95e6-c2d81f17ec34'::uuid, NULL::uuid, 7538, 5769, 'M.a', '2025-06-08T09:41:18Z'::timestamptz),
('8686e168-08d7-55b1-a44a-64f4104e943b'::uuid, NULL::uuid, 7538, 10291, 'Risk factors IV ( cause) , anemia waan Dv', '2025-07-22T15:20:00Z'::timestamptz),
('9ac8a807-d135-5c65-bb53-63bb64f7d955'::uuid, NULL::uuid, 7538, 10325, 'Risk factor(IV)
Anemia (Dv)', '2025-07-27T09:30:35Z'::timestamptz),
('56ecabdd-b8a9-54ab-8c22-4a3f2f3755ad'::uuid, NULL::uuid, 7538, 10392, 'Factor Risk(IV), anemia among pregnant(DV)', '2025-08-07T07:31:28Z'::timestamptz),
('bd68d222-6825-5a50-9a01-faf5a50b9b60'::uuid, NULL::uuid, 7538, 9129, 'Thanks engineer', '2025-09-07T11:52:30Z'::timestamptz),
('af0851d1-2818-586a-a58d-e7b4ac9fb6f8'::uuid, NULL::uuid, 7538, 9841, 'Risk factors [ iv] anemia [ dv]', '2025-10-03T17:30:37Z'::timestamptz),
('41f3c286-a685-579c-8c84-bc0fa73e61c2'::uuid, NULL::uuid, 7538, 11056, 'Risk factors (causes)
Anemia among pregnancy (effect)', '2025-10-21T11:32:24Z'::timestamptz),
('b4cd0db0-5de9-5d30-95f0-6c4a0ef0ac17'::uuid, NULL::uuid, 7538, 11404, 'factors (IV) Anemia among pregnancy (DV)', '2025-12-22T09:24:40Z'::timestamptz),
('1e292735-69d1-52f4-b70c-e1b0dc9471a3'::uuid, NULL::uuid, 7538, 11848, 'IV : Computerized accounting 
DV: Financial performance 
key words: importance 
prepositions: of, towards , at 
specific area: IBS mogdish somali', '2026-08-03T06:27:05Z'::timestamptz),
('526436e3-57ec-5392-a759-127c3d7ccc30'::uuid, NULL::uuid, 7538, 12639, 'It’s clear 100% thanks teacher', '2026-10-18T05:32:27Z'::timestamptz),
('c6e654e9-a231-5261-916d-bdeafe0f3bbe'::uuid, NULL::uuid, 7539, 5698, 'Good', '2023-12-06T10:01:46Z'::timestamptz),
('512a5cc3-c702-5908-af95-f3a83c811313'::uuid, 'c6e654e9-a231-5261-916d-bdeafe0f3bbe'::uuid, 7539, 5698, 'Good', '2023-12-06T10:01:52Z'::timestamptz),
('769248c4-066a-56a9-8871-6d4e8c3dc9f6'::uuid, NULL::uuid, 7539, 5698, 'Good', '2023-12-06T10:03:39Z'::timestamptz),
('73ee74d2-b4aa-5489-81fc-be88c89855fb'::uuid, '769248c4-066a-56a9-8871-6d4e8c3dc9f6'::uuid, 7539, 5698, 'Good', '2023-12-06T10:03:49Z'::timestamptz),
('df36a4d8-733f-5a82-ba18-4bd727269336'::uuid, 'c6e654e9-a231-5261-916d-bdeafe0f3bbe'::uuid, 7539, 5698, 'Good', '2023-12-06T10:03:55Z'::timestamptz),
('db308e48-5f23-5e56-9527-2289f0e7bb14'::uuid, NULL::uuid, 7539, 5257, 'good', '2023-12-22T15:56:41Z'::timestamptz),
('cd9305fb-47f7-5264-91e0-5ce5093c40bf'::uuid, NULL::uuid, 7539, 6037, 'Excellent', '2024-01-02T06:17:03Z'::timestamptz),
('e252b8a7-9fcc-5c71-9eef-ce5421d1e63b'::uuid, NULL::uuid, 7539, 6177, 'ma sha Allah I''m really admired the easy way that you make us understand the lessons. may Allah grant u wisdom.', '2024-01-31T19:29:14Z'::timestamptz),
('2956404c-f4fe-552c-bd00-3e2330d8c7a6'::uuid, NULL::uuid, 7539, 1949, 'Nice presentation', '2024-02-01T05:51:55Z'::timestamptz),
('f1a9e79a-0be7-5ffa-a022-7d18f84bfea7'::uuid, NULL::uuid, 7539, 6227, 'well', '2024-03-05T19:34:35Z'::timestamptz),
('5b916808-1ff9-5b1d-b30c-1fb841354090'::uuid, NULL::uuid, 7539, 5757, 'Well', '2024-03-07T13:18:11Z'::timestamptz),
('1a89aac9-e7c7-5e5b-8feb-5659162ef4a1'::uuid, NULL::uuid, 7539, 5757, 'Well', '2024-03-07T13:18:24Z'::timestamptz),
('cc2f2a77-9b78-5ee1-a346-5cd6d243a1af'::uuid, NULL::uuid, 7539, 6230, 'Well done', '2024-03-11T19:40:25Z'::timestamptz),
('ebf764c0-5124-5a0c-be20-2bcae40972c1'::uuid, NULL::uuid, 7539, 6264, 'Well done', '2024-03-19T06:47:55Z'::timestamptz),
('7d4558fb-b47e-5f7d-9671-b1d026338139'::uuid, NULL::uuid, 7539, 6149, 'thank you well explained', '2024-05-23T17:01:56Z'::timestamptz),
('69cc7e87-e273-5977-b192-a1cc79f02f90'::uuid, NULL::uuid, 7539, 6432, 'Thanks, Lecturer you have done the best.', '2024-06-02T07:45:03Z'::timestamptz),
('4ec36b16-6f2b-570f-8e4d-f410ecd3993c'::uuid, NULL::uuid, 7539, 6432, 'Thanks, Lecturer you have done the best.', '2024-06-02T07:45:13Z'::timestamptz),
('719ca51e-2586-5fa3-83c2-845b78c530f1'::uuid, NULL::uuid, 7539, 6448, 'thanks', '2024-07-03T06:18:10Z'::timestamptz),
('83a6fe3e-c228-5cb3-a376-1f2c46505dcd'::uuid, 'cc2f2a77-9b78-5ee1-a346-5cd6d243a1af'::uuid, 7539, 6448, 'mahadsanid', '2024-07-03T06:26:43Z'::timestamptz),
('7c3e89a3-3cf3-552a-bba6-8652ee1fb69d'::uuid, NULL::uuid, 7539, 6306, 'Thanks Ustaad', '2024-07-15T15:58:58Z'::timestamptz),
('018a720e-0867-59fd-8d82-5f2a2e899da2'::uuid, NULL::uuid, 7539, 6684, 'qaybtan wxa aad ku ogaanaysaa inta chapter ee researchka laga qoro in ay yihiin five chapters siyaabo kla duwana la raco adiga oo ka eegaya mid kasta waxa lagaga baahanyahy saddexda chapter ee hore waxa loo yaqqana proposal  sadexda danbena waxa loo yaqana thesis . sida oo kale waxa aynu o gaanay waxa ay kala yihin proposal and thesis .', '2024-07-27T07:15:10Z'::timestamptz),
('07118b57-09ef-5c46-8391-0d752b654e29'::uuid, NULL::uuid, 7539, 6944, 'Thank you ustad', '2024-09-15T18:26:15Z'::timestamptz),
('097c22c5-1a38-578d-87ef-61fd4b8a5a78'::uuid, NULL::uuid, 7539, 6882, 'Tĥsnks ustaad', '2024-09-28T18:49:18Z'::timestamptz),
('7a116099-6354-53df-8ef5-dbeb00288f6d'::uuid, NULL::uuid, 7539, 7192, 'Thanks teacher', '2024-10-08T09:58:27Z'::timestamptz),
('70181a49-e23b-56e9-b99e-2d081a62746c'::uuid, NULL::uuid, 7539, 7160, 'Thank you teacher for your lecture', '2024-10-08T12:24:12Z'::timestamptz),
('09b8eb80-4a65-56c6-b6af-53fba34e81f0'::uuid, NULL::uuid, 7539, 8986, 'Thanks our be loved Teacher Abdi Nor', '2025-02-09T11:46:08Z'::timestamptz),
('947e53e2-a57a-5429-b4a5-ec2ead992059'::uuid, NULL::uuid, 7539, 9385, 'thanks ustad Abdinoor.', '2025-03-18T09:10:31Z'::timestamptz),
('cc95f9da-5b52-5f3d-8fbd-987489ce0174'::uuid, NULL::uuid, 7539, 6666, 'pdf ka casharka sideen ku heli karaa ?', '2025-06-03T05:52:31Z'::timestamptz),
('83ae6b52-edf2-5007-8738-ccffc5793517'::uuid, '018a720e-0867-59fd-8d82-5f2a2e899da2'::uuid, 7539, 10386, 'Wow thankz', '2025-08-05T14:56:41Z'::timestamptz),
('0d30cf61-3c80-5b68-ad73-015b75cd9bac'::uuid, 'cc95f9da-5b52-5f3d-8fbd-987489ce0174'::uuid, 7539, 10386, 'Resources ayaa ka heli kartaa', '2025-08-05T15:06:04Z'::timestamptz),
('ecc49f23-c201-572e-a018-cae47a060ab6'::uuid, NULL::uuid, 7541, 5516, 'CHAPTER 1 BUILD UP WUXUU LEEYAHAY ERROR 3015', '2023-08-16T17:54:38Z'::timestamptz),
('16af8cb0-3e6f-5b50-ac13-673c87eb08eb'::uuid, NULL::uuid, 7541, 5733, 'hassan baari', '2023-11-22T10:57:44Z'::timestamptz),
('d4b0dfed-504c-50cc-9a3c-e1e6bd1e846b'::uuid, '16af8cb0-3e6f-5b50-ac13-673c87eb08eb'::uuid, 7541, 5733, 'hassan baari', '2023-11-22T10:58:45Z'::timestamptz),
('63209c3f-375f-5c6b-8c79-1533cdb94843'::uuid, 'ecc49f23-c201-572e-a018-cae47a060ab6'::uuid, 7541, 5733, 'hassan baari', '2023-11-22T11:45:08Z'::timestamptz),
('8b15fb85-63e9-56d8-8f5f-52decfeb7b49'::uuid, 'ecc49f23-c201-572e-a018-cae47a060ab6'::uuid, 7541, 5733, 'Hassan baari weeye', '2023-11-22T11:46:03Z'::timestamptz),
('fc4d2662-6148-5595-bc6b-407090d1ec19'::uuid, NULL::uuid, 7541, 5830, 'Cilada iga haysato chapter one build upka', '2023-12-05T21:44:26Z'::timestamptz),
('cacefa50-a4bc-5ae2-96aa-9386638950e3'::uuid, NULL::uuid, 7541, 5698, 'Thanks', '2023-12-10T05:22:56Z'::timestamptz),
('3f6e4e21-8d7a-5984-95ee-d377ee3c501f'::uuid, 'cacefa50-a4bc-5ae2-96aa-9386638950e3'::uuid, 7541, 5698, 'Thanks', '2023-12-10T05:23:03Z'::timestamptz),
('04371f26-ee85-5d1c-9d1a-2d0cd8daea24'::uuid, NULL::uuid, 7541, 5698, 'Thanks', '2023-12-10T05:24:54Z'::timestamptz),
('81bda879-6c60-5688-b8ff-ae12810dac1a'::uuid, '04371f26-ee85-5d1c-9d1a-2d0cd8daea24'::uuid, 7541, 5698, 'Thanks', '2023-12-10T05:25:02Z'::timestamptz),
('90f180ed-9b99-576c-9063-8f4586170c87'::uuid, '16af8cb0-3e6f-5b50-ac13-673c87eb08eb'::uuid, 7541, 5698, 'Thanks', '2023-12-10T05:25:14Z'::timestamptz),
('af3478fe-955f-5628-bb34-2f3b99bdf06e'::uuid, NULL::uuid, 7541, 5618, 'Sorry, no Slides of the whole course in the resource folder. Only defence slide is present there. This means if you need even a little bit information you have to watch video again.', '2023-12-21T07:28:26Z'::timestamptz),
('696fcb30-8dc6-5193-b3bc-1bf22bf54d2d'::uuid, NULL::uuid, 7541, 5888, 'eng.Abdinor Waxaan Ku Weydiin Version ke igu fiican Word caadi ahaan..', '2023-12-21T18:23:56Z'::timestamptz),
('331fda33-cbc5-53f9-8ad7-c9379b831f80'::uuid, '696fcb30-8dc6-5193-b3bc-1bf22bf54d2d'::uuid, 7541, 3, 'Mar walba version-ka ugu danbeyey sida Office 2022 +', '2023-12-21T19:52:04Z'::timestamptz),
('88eb6b96-92ef-5949-b51c-825598411fca'::uuid, 'af3478fe-955f-5628-bb34-2f3b99bdf06e'::uuid, 7541, 3, 'Ustaad Course-ka Slides-keda wey la socdaaan fadlan degso PDF aahaan ayaad u degsan kartaaa dhamaan casharaada hal file lagu so koobey', '2023-12-21T19:54:02Z'::timestamptz),
('1fe21fa2-e8ad-5134-b0ff-de47ef1ca0ab'::uuid, NULL::uuid, 7541, 6029, 'Than you Dr', '2023-12-30T11:17:24Z'::timestamptz),
('3c454ea8-bb26-5ba7-8a38-70cd2b19953b'::uuid, NULL::uuid, 7541, 6029, 'Casharka isagoo buug ahaana miyaan Heli karaa si aan iskugu dhex wado akhris iyo daawasho uyo paratical ba Dr walanwal?', '2023-12-30T11:18:42Z'::timestamptz),
('74cb33d4-084b-50ff-88d1-da430fa7a1e0'::uuid, NULL::uuid, 7541, 5174, 'It was good explanation, you simply understand  the point', '2024-01-13T13:15:38Z'::timestamptz),
('5be0d9b8-5a4e-5a40-8303-41bf98fec797'::uuid, '74cb33d4-084b-50ff-88d1-da430fa7a1e0'::uuid, 7541, 2075, 'It was fantastic lessons', '2024-01-25T20:26:23Z'::timestamptz),
('883249ef-8ee8-525b-aeff-6ee8ee361613'::uuid, NULL::uuid, 7541, 6095, 'very interesting', '2024-01-28T09:46:35Z'::timestamptz),
('f7dae976-5641-5105-88ad-4a6c248ffbec'::uuid, NULL::uuid, 7541, 5683, 'Very good', '2024-02-02T08:05:37Z'::timestamptz),
('22917207-f390-5426-8d29-7b75b63ead96'::uuid, NULL::uuid, 7541, 6230, 'Maansha allaah', '2024-03-12T18:33:14Z'::timestamptz),
('abc9e8f7-1640-5679-adfe-4eb2c771b00f'::uuid, NULL::uuid, 7541, 6221, 'weldone', '2024-03-21T17:54:49Z'::timestamptz),
('b5f9c02c-c086-58d1-840a-c738b50a8273'::uuid, NULL::uuid, 7541, 6318, 'Mahadsanid ustaad', '2024-04-08T04:25:23Z'::timestamptz),
('89d4c6f9-0d4e-5f1c-a475-826f6209cb8d'::uuid, 'abc9e8f7-1640-5679-adfe-4eb2c771b00f'::uuid, 7541, 6375, 'mahadsanid ustad', '2024-05-16T06:01:16Z'::timestamptz),
('39ce042a-1ce1-515c-8670-1bc024f72881'::uuid, NULL::uuid, 7541, 6209, 'justify, modify, kuma arkin align right, center, align left kaliya ayuu iiso qoraa maxaan sameeya banaanka ayaan ku arkay justify lkn gudaha markaan galo oo normalka soo saxaayo ma iiso qabanayo batankaas', '2024-07-10T16:32:04Z'::timestamptz),
('e9c3981a-01c3-5a25-bb5c-a4cd6e113ba2'::uuid, NULL::uuid, 7541, 6619, 'thank you ustad siwacn baa ufhmy', '2024-07-11T13:17:06Z'::timestamptz),
('aefa8ba5-441e-55a6-a578-5546c43922bb'::uuid, '39ce042a-1ce1-515c-8670-1bc024f72881'::uuid, 7541, 1, 'office old version isticmaaloysaaa office 2019 ityo wixi ka danbeeyey isticmaal plz', '2024-07-13T05:36:38Z'::timestamptz),
('441fcaf4-8660-5f97-bf19-207c8d3d12c8'::uuid, NULL::uuid, 7541, 6306, 'Thanks ustaad', '2024-07-15T19:41:09Z'::timestamptz),
('7016d74a-19f8-5d1f-93e1-f47658af97db'::uuid, NULL::uuid, 7541, 6639, 'Mahadsanid Macalin', '2024-07-17T03:15:46Z'::timestamptz),
('09ec6e28-cb98-588c-b50e-07c06f77bf4b'::uuid, '883249ef-8ee8-525b-aeff-6ee8ee361613'::uuid, 7541, 6343, 'thanks', '2024-07-30T15:02:49Z'::timestamptz),
('241c0409-0658-5073-8c78-8f1464bac18d'::uuid, NULL::uuid, 7541, 6743, 'templants xage ka helyo', '2024-08-14T15:13:49Z'::timestamptz),
('06bfccf8-18be-5e91-ba2e-c858ba13417b'::uuid, '241c0409-0658-5073-8c78-8f1464bac18d'::uuid, 7541, 1, 'Qeybta Resource-ka ayaad ka heleysaaa, ama la xariir 610887755 isaga ku cawinaya', '2024-08-14T17:58:54Z'::timestamptz),
('2c5a3b7b-16ad-55fb-bb76-92640c00e09d'::uuid, NULL::uuid, 7541, 7044, 'proposal mala quri karro miyaa ustaad after book', '2024-09-14T03:06:02Z'::timestamptz),
('ecd61856-47f7-58d6-a12c-9498d5f92db6'::uuid, NULL::uuid, 7541, 6944, 'Thanks ustd', '2024-09-15T18:53:25Z'::timestamptz),
('73c99956-5d34-5f8d-9112-51206c3c76b1'::uuid, NULL::uuid, 7541, 6443, 'hagida jaamacada waxay ileedahay margins ka page ka dhamaan waa inay noqdaan 1.5 kaas waanaa raacikaraa sow maha maadaama ustaad left un 1.5 kadhigtay', '2024-09-17T07:08:06Z'::timestamptz),
('a6fa7409-d6a4-5da0-892d-30506680d92a'::uuid, '73c99956-5d34-5f8d-9112-51206c3c76b1'::uuid, 7541, 1, 'haaaa marwalba Guidline-ka jamacada ayaad raceysaaa..

Halkan waxa lagugu barayo waa technical lkn guidline-ka jamacadaada 
raac

guuleyso', '2024-09-17T08:00:46Z'::timestamptz),
('ae7f61f5-d73b-5c3f-9eb3-7339b6bfb0ab'::uuid, NULL::uuid, 7541, 7192, 'Thanks teacher', '2024-10-08T11:38:53Z'::timestamptz),
('186c63f4-b4fe-54f1-977d-2a01f88538e5'::uuid, NULL::uuid, 7541, 6816, 'Thanks teacher', '2024-10-09T18:06:04Z'::timestamptz),
('6a194356-83fa-5a3c-812f-25ea76c11fd4'::uuid, '3c454ea8-bb26-5ba7-8a38-70cd2b19953b'::uuid, 7541, 4561, 'haaaaaaaaaaa', '2024-11-25T10:28:44Z'::timestamptz),
('3e7140c2-5e83-509c-9d00-8b4983fc6995'::uuid, NULL::uuid, 7541, 8391, 'mahadsanid ustaad', '2024-12-03T07:57:40Z'::timestamptz),
('4a7a560c-d90a-57e0-b3be-fdc0e2d169b0'::uuid, NULL::uuid, 7541, 8441, 'Mahadsanid ustaad allaha kubarakeeyo', '2024-12-05T12:51:10Z'::timestamptz),
('e01d922a-86c3-5888-b399-74ff048d4699'::uuid, NULL::uuid, 7541, 8404, 'Ustaadii heading two all caps  maan ka dhigaa mise small  ka dhigaaa', '2024-12-09T08:04:43Z'::timestamptz),
('24562f48-cd15-53ff-bcb9-b7e92b1afab0'::uuid, NULL::uuid, 7541, 6296, 'Very good! Actually it''s so important lesson.', '2024-12-10T19:07:10Z'::timestamptz),
('3d04310c-cbc2-5784-8e1b-1aacee56b83e'::uuid, NULL::uuid, 7541, 9169, 'Thanks ustaad, aad  baan u fahmay ka shaqsi ahaan. headings, line spacing, and paper size.', '2025-03-14T08:38:17Z'::timestamptz),
('bc0d0215-cf95-56d4-ac44-92ea8623116a'::uuid, NULL::uuid, 7541, 9200, 'Thanks teacher, aad io aad u fahmay', '2025-04-19T05:01:18Z'::timestamptz),
('7139d6c0-1cc4-534e-b060-787f0830884e'::uuid, NULL::uuid, 7541, 9231, 'H', '2025-04-24T12:52:16Z'::timestamptz),
('666bd66c-1278-5a26-b9d8-a9dce4688460'::uuid, '7139d6c0-1cc4-534e-b060-787f0830884e'::uuid, 7541, 5604, 'sidee ku heli karaa resourceska ustaad.   mahadsanid.', '2025-05-17T04:00:52Z'::timestamptz),
('26f2fd07-dbf3-5a6c-b948-8a16c6d94380'::uuid, '7139d6c0-1cc4-534e-b060-787f0830884e'::uuid, 7541, 9199, 'Aniga xitaa waan u baahanay wlhi lkn meeshi laga helii lahaa ayaanba aqoon', '2025-05-29T06:45:47Z'::timestamptz),
('f9b4b6ff-279e-5e5e-8790-ea129b5ac0b6'::uuid, NULL::uuid, 7541, 9727, 'Ustaad mar waliba ma qasab baa in lagu daro Background of the study oo kala ah:-
1.1.1 Historical Perspective 
1.1.2 theoretical perspective 
1.1.3 conceptual perspective 
1.1.4 contextual perspective', '2025-06-02T10:59:24Z'::timestamptz),
('a2db4f12-0163-5e71-8d90-bc22d904114d'::uuid, NULL::uuid, 7541, 9858, 'Sidee source aan uwada ubaahanahay u heli karaa', '2025-06-24T17:30:38Z'::timestamptz),
('200114d8-2bba-537b-aa5e-f202335a0da3'::uuid, NULL::uuid, 7541, 9196, 'Good', '2025-08-09T05:04:08Z'::timestamptz),
('b47fe868-e5c3-5672-be33-4f4f04003ab1'::uuid, NULL::uuid, 7541, 9133, 'Very good', '2025-08-31T07:28:42Z'::timestamptz),
('a1e48fbf-b540-59c8-8bd5-fa3e412c8ed3'::uuid, NULL::uuid, 7541, 10448, 'nice', '2025-08-31T12:52:37Z'::timestamptz),
('d10fefec-811b-5f02-8fb6-1bb4463c5f7c'::uuid, NULL::uuid, 7541, 4955, 'I understand clearly', '2025-10-17T05:20:42Z'::timestamptz),
('43d00435-ac45-543c-a16e-713347884a03'::uuid, NULL::uuid, 7542, 5406, 'Maansha’allah Lecture', '2023-04-17T17:22:52Z'::timestamptz),
('aa9a5acd-2fe8-5357-b6c8-471d28d2ef43'::uuid, NULL::uuid, 7542, 5698, 'Thanks', '2023-12-10T05:30:15Z'::timestamptz),
('8026bd7f-41d9-5cc2-b2fc-40cfc7f8b461'::uuid, 'aa9a5acd-2fe8-5357-b6c8-471d28d2ef43'::uuid, 7542, 5698, 'Thanks', '2023-12-10T05:30:21Z'::timestamptz),
('60be7325-9054-526f-b96e-88a6d9a40b30'::uuid, NULL::uuid, 7542, 5888, 'thanks Allot Jazaklah Allaha Ku sharfo Eng.Abdinor', '2023-12-21T18:17:51Z'::timestamptz),
('dedef9af-4073-5cec-931c-47b5024b6a41'::uuid, NULL::uuid, 7542, 6029, 'Small Business maxa colorka u bedeshay ustaad maadama khadka madow uu yahay inta kale miyaanan sidaas loo daysan karaynin', '2024-01-01T06:44:32Z'::timestamptz),
('c31e3f53-5fa4-5ee2-b2e0-e013021585c7'::uuid, NULL::uuid, 7542, 6126, 'Marka chapter one  la joogo Introduction lama qoro miyaa,Ustaad', '2024-04-27T14:11:57Z'::timestamptz),
('fa5276b0-c713-5a6e-b79d-bb9e43415ef7'::uuid, NULL::uuid, 7542, 6632, 'scopus marka laga hubin hayo Buugga ama article waxa lasoo qaadan hayo ee lasoo copy garayn hayo muxuu yahay, bugga hada aad wax nagu tusaysid ustaad waxaad soo qaadatay MDPI anigu title markaan kayga rabo inaan hubiyo maxaan soo copy yaystaa halkaa nooyara faahfaahi mahadsanid', '2024-07-10T06:34:58Z'::timestamptz),
('4270353f-82e3-562a-8588-c5b3e7c81a85'::uuid, NULL::uuid, 7542, 6632, 'Book markaan hubin hayo maxaan soo copy yaystaa?', '2024-07-10T06:38:33Z'::timestamptz),
('944149e7-436c-5636-9e95-62444bc92194'::uuid, NULL::uuid, 7542, 6306, 'Thanks Ustad', '2024-07-15T19:55:51Z'::timestamptz),
('01ef4c61-7b38-5d7a-9860-c8fcb7e0a579'::uuid, NULL::uuid, 7542, 6383, 'Ustaad hadii aan helo hal book oo ku saabsan cinwankyga 
Qasab oo aana ka helo 
Background 
Globally 
In Africa

Ma abo link ayaan soo qadanayaa
Meshaas baan aad ugu wareeray

Mahadsanid', '2024-09-17T15:42:34Z'::timestamptz),
('a1beb786-3739-587c-8a4a-320131ab77e1'::uuid, NULL::uuid, 7542, 7205, 'Thanks ustaad', '2024-10-11T08:51:59Z'::timestamptz),
('61951991-4e24-528b-8e2a-1af6767931e4'::uuid, NULL::uuid, 7542, 7187, 'very nice', '2024-10-19T07:58:26Z'::timestamptz),
('20dbf3dd-fd2c-5322-b4fe-ce5c4b060cb7'::uuid, 'a1beb786-3739-587c-8a4a-320131ab77e1'::uuid, 7542, 6555, 'thaks ustaad', '2025-01-15T14:57:38Z'::timestamptz),
('6ab1536f-5fd3-5299-bfa8-afc23f60df96'::uuid, '4270353f-82e3-562a-8588-c5b3e7c81a85'::uuid, 7542, 9174, 'waxaad soo copy gareysneysa. Title journal ka lagu soo publish gareeyey article  ka aad rabtid in aad xigatid', '2025-05-30T14:29:50Z'::timestamptz),
('7468c534-3056-56e3-9429-73e6388021c0'::uuid, NULL::uuid, 7542, 9727, 'ustaad mala kala hormarin karaa markii la raadinaayo xogta IV IYO DV', '2025-06-02T17:31:51Z'::timestamptz),
('7eb162d8-4566-582d-8bad-1d122086ae07'::uuid, NULL::uuid, 7542, 9858, 'Thanks', '2025-06-25T18:54:27Z'::timestamptz),
('4d9031fc-a9d9-59e2-825e-92fc9a15764a'::uuid, NULL::uuid, 7542, 10661, 'What is iv my teacher?', '2025-09-11T16:00:05Z'::timestamptz),
('5e1bbe2a-7523-53f6-89cc-560d2c6b29e8'::uuid, NULL::uuid, 7542, 11020, 'Asc ustaad markii aan article qorayo oo Liga rabo only introduction ma,igu filan tahay in aan 3 article aan xogta ka qaato madama aay kala Duwan yihin theese Book iyo article', '2025-10-13T08:08:32Z'::timestamptz),
('535f75de-aeee-5ab7-81bd-be3f66414d51'::uuid, NULL::uuid, 7542, 9858, 'Good', '2025-10-26T11:28:30Z'::timestamptz),
('5559cde3-6141-566c-b3cb-8646e9d147dc'::uuid, NULL::uuid, 7542, 11434, 'Hostorical malaga qoraa both IV and DV mise mid kaliyaa laga qoraaa?', '2026-01-12T18:49:32Z'::timestamptz),
('9cf807a5-5abe-524a-82cf-8f2de4646021'::uuid, NULL::uuid, 7543, 5406, 'Clear problem statement Lacture', '2023-04-17T17:37:07Z'::timestamptz),
('cab79801-49df-5a23-a176-679c26edb8dc'::uuid, NULL::uuid, 7543, 5698, 'Thanks', '2023-12-10T05:30:51Z'::timestamptz),
('9c5763a8-ac89-5f46-ad6c-20ffbc25924b'::uuid, 'cab79801-49df-5a23-a176-679c26edb8dc'::uuid, 7543, 5698, 'Thanks', '2023-12-10T05:30:59Z'::timestamptz),
('c2c848da-a0c1-5106-8316-4f8d275a47ed'::uuid, NULL::uuid, 7543, 2376, 'THANKS USTD', '2024-05-22T06:38:57Z'::timestamptz),
('3782f9b1-38d2-51e6-83eb-63a39df90eb3'::uuid, NULL::uuid, 7543, 6632, 'thank you teacher', '2024-07-15T08:53:14Z'::timestamptz),
('bc139837-1ebf-5a2c-bccd-d49348328374'::uuid, NULL::uuid, 7543, 6944, 'shukran ust', '2024-09-24T17:50:59Z'::timestamptz),
('59d65c29-cf50-510e-9b21-c0a4d7904098'::uuid, NULL::uuid, 7543, 7192, 'Thanks teacher', '2024-10-13T04:05:10Z'::timestamptz),
('2bc61d63-82c5-537f-b33b-b57172b6123f'::uuid, NULL::uuid, 7543, 9858, 'Thanks', '2025-06-27T17:10:50Z'::timestamptz),
('b4e7c88b-9bd2-549e-8e15-4b95f9124c7a'::uuid, NULL::uuid, 7543, 11020, 'Asc ustaad ka waran haddii waxaan aan baarayo gab ka jiro Cid iga horeysay xalisay maxaan sameyna Ma,iskaga taga Topic', '2025-10-13T08:21:54Z'::timestamptz),
('1e12c5a4-5471-5f42-9c14-afb8f8595d8b'::uuid, NULL::uuid, 7543, 11020, 'Asc ustaad  problem statement waxaan  ku qora gacanteyda Maha wax aan article kale iyo Book kale aan ka soo qadanayo ma,ahan sidasi ayaan  u fahmay', '2025-10-13T08:55:59Z'::timestamptz),
('cdae5128-6353-5261-97d1-0e032cfdbaa5'::uuid, NULL::uuid, 7543, 11371, 'Buuga xageen ka heli karaa', '2025-12-03T13:15:04Z'::timestamptz),
('029cd42f-8564-57ba-a7b5-28c6e6d4b1e9'::uuid, NULL::uuid, 7543, 11343, 'theoretical, concentual and contextual dimensions lama  qoraayo miyaa ustadi historical bes maa laqoraa marka buuga la diyaarinaayo', '2025-12-04T05:30:04Z'::timestamptz),
('3c652249-066a-5b6a-953b-4c1fa2bdf23d'::uuid, NULL::uuid, 7544, 5698, 'Thanks', '2023-12-10T05:32:05Z'::timestamptz),
('7f0caf7c-62d3-583c-98d4-442d5d5633bb'::uuid, '3c652249-066a-5b6a-953b-4c1fa2bdf23d'::uuid, 7544, 5698, 'Thanks', '2023-12-10T05:32:12Z'::timestamptz),
('698ecc36-b6e6-5728-a3a6-9b4f72deee4b'::uuid, '3c652249-066a-5b6a-953b-4c1fa2bdf23d'::uuid, 7544, 6001, 'Thanks teacher', '2024-01-15T12:58:26Z'::timestamptz),
('6fe4318b-ff44-5b67-b9c6-3afc3f2b5cb5'::uuid, NULL::uuid, 7544, 6254, 'Asc ustaad aniga oo dhameystey ayuun ii furmeyn casharka xiga maxaa dhacey', '2024-06-14T07:23:52Z'::timestamptz),
('674a208e-606a-52bc-ba08-96988a34e3dc'::uuid, '6fe4318b-ff44-5b67-b9c6-3afc3f2b5cb5'::uuid, 7544, 1, 'Mark as complete inaad dhahdo waa muhiim si aad muqalka xiga ugu gudubto', '2024-06-15T02:59:55Z'::timestamptz),
('8bc8304f-424d-509e-bb73-fd517767e75a'::uuid, '3c652249-066a-5b6a-953b-4c1fa2bdf23d'::uuid, 7544, 10184, 'Thank you so much, Ustaad. I greatly appreciate all the detailed explanations and examples, which have been very helpful.', '2025-11-16T09:25:51Z'::timestamptz),
('b63c5f91-acc8-55be-a50e-aac222d8a2c4'::uuid, NULL::uuid, 7545, 5698, 'Thanks', '2023-12-10T05:32:48Z'::timestamptz),
('05c4a2ae-9b45-551f-a08b-b9565f196905'::uuid, NULL::uuid, 7545, 6001, 'Thanks teacher', '2024-01-21T16:03:08Z'::timestamptz),
('b64aa25e-9925-5da4-afcf-8defbf895ca5'::uuid, 'b63c5f91-acc8-55be-a50e-aac222d8a2c4'::uuid, 7545, 4877, 'mahadsanid eng', '2024-12-29T11:42:27Z'::timestamptz),
('493cbde2-2a99-595f-aa1f-e5369fecad7f'::uuid, NULL::uuid, 7545, 9858, 'thanks', '2025-06-30T16:40:51Z'::timestamptz),
('984d102c-ac64-55a4-8918-45b906aaf50f'::uuid, NULL::uuid, 7547, 5698, 'Thanks', '2023-12-10T05:33:29Z'::timestamptz),
('f3e6fc7b-3c33-5892-aebd-4b12479ecc9c'::uuid, '984d102c-ac64-55a4-8918-45b906aaf50f'::uuid, 7547, 5698, 'Thanks', '2023-12-10T05:33:35Z'::timestamptz),
('12eee58f-e565-5f07-ba59-54a9dff2f624'::uuid, NULL::uuid, 7547, 5888, 'teacher Qeebta Groups Meel laga so Furan karo Ma jirtaa Madama Owsan Qeebta Shapes igaga so Muqaneyn', '2023-12-27T14:51:34Z'::timestamptz),
('5b925dfb-540a-5c72-a454-4956b655992c'::uuid, NULL::uuid, 7547, 5878, 'Maasha allah', '2024-01-07T06:11:57Z'::timestamptz),
('af1192c8-4e52-55f7-a6e5-c8c8ed036b4b'::uuid, NULL::uuid, 7547, 6029, 'asc ustaad obectives ki ayaad iv ahaan u isticmaashay miaa', '2024-01-12T22:32:38Z'::timestamptz),
('1902e354-68df-5168-b5e8-77f6c8baeea4'::uuid, '12eee58f-e565-5f07-ba59-54a9dff2f624'::uuid, 7547, 6059, 'page layout  ayuu kaaga soo muuqanaa', '2024-01-13T14:43:30Z'::timestamptz),
('e5f0e865-a98e-5821-b875-d669b5d5236f'::uuid, 'af1192c8-4e52-55f7-a6e5-c8c8ed036b4b'::uuid, 7547, 6059, 'research objective ka iyo research  question ka labaduba waxay ka imaanayaan IV gaaga', '2024-01-13T14:45:23Z'::timestamptz),
('16d91acd-19cf-5a53-9ca3-e047d7d7fc83'::uuid, NULL::uuid, 7547, 6059, 'thanks teacher 100%', '2024-01-13T14:45:49Z'::timestamptz),
('e0a7e1e5-5276-5c91-9c0c-848af6acd8ac'::uuid, NULL::uuid, 7547, 6059, 'rate ka mesha laga siinaayo macalinka ma arkin', '2024-01-13T14:47:57Z'::timestamptz),
('55ef5307-edbe-53eb-ac57-6e8b579f8e74'::uuid, '984d102c-ac64-55a4-8918-45b906aaf50f'::uuid, 7547, 5440, 'Ustow shopeka marka sameynayo hdu colar noqodo xagee Calarka kaga qadaa', '2024-03-11T13:32:12Z'::timestamptz),
('875dbebc-fbbb-553c-8d68-55b2decdc355'::uuid, NULL::uuid, 7547, 6230, 'Maansha allaah', '2024-03-16T20:45:17Z'::timestamptz),
('537f0861-f390-54f8-a4c5-5cabaccd688b'::uuid, NULL::uuid, 7547, 6306, 'thanks', '2024-07-15T21:13:26Z'::timestamptz),
('a5e6cae9-f3d2-5294-8eaf-1d86a1c79287'::uuid, NULL::uuid, 7547, 6343, 'thanks', '2024-07-31T08:30:24Z'::timestamptz),
('d3ec84c9-9882-5ea0-99ea-f2e545747ac3'::uuid, NULL::uuid, 7547, 6168, 'Notepad link sidee lagu helaa', '2024-08-26T14:55:32Z'::timestamptz),
('c33e5d2c-4d80-5cce-be12-12d87f881516'::uuid, NULL::uuid, 7547, 6891, '5', '2024-09-10T15:09:08Z'::timestamptz),
('49741b21-bb40-52a7-934e-c26d09e8ec3c'::uuid, NULL::uuid, 7547, 6768, '5', '2024-10-14T07:53:09Z'::timestamptz),
('be4ce881-b9bd-5b8f-8649-48ee890a1af7'::uuid, NULL::uuid, 7547, 7076, 'i have been finishing chapter one but I am confused. who understood very well my colleagues', '2024-10-14T08:12:44Z'::timestamptz),
('f82aab3a-6e93-560f-bc5a-15a458d12fc8'::uuid, NULL::uuid, 7547, 6941, 'waxa rabay in layga caawiyo sida conceptual framework uga sameyna ciwaanka The role of school libraries in promoting lifelong reading habitis of secondary students. waxaa ku wareeray sida loo jejebinayao IV iyo DV', '2024-12-23T14:04:57Z'::timestamptz),
('c3902058-609c-5ea9-9bd0-a4fe5021d629'::uuid, NULL::uuid, 7547, 8756, 'm.a dr walanwal . aad iyo aad u mahadsantahay.', '2025-06-25T04:09:29Z'::timestamptz),
('04b5ccd8-fc26-550d-8303-c2f83a9cb46f'::uuid, NULL::uuid, 7547, 9858, 'Thanks', '2025-06-30T17:17:21Z'::timestamptz),
('32f39d71-1553-5270-8605-f5d0d58da776'::uuid, NULL::uuid, 7549, 5550, 'asc ustaad qaybaha aad hoos gaysay motivation ka ee ah
Promotion, Rewards and Training inkastoo ay yihiin motivation ka oo lajajabiyay hadana ma ka dhigi karaa
2.1 Motivation
2.2 Promotion
2.3 Rewards
2.4 Training
hadaan saas uqoro caqabad miyay keenayaan?', '2023-06-19T13:22:20Z'::timestamptz),
('eec8e960-f209-5a6b-b387-0e3c52c2b62b'::uuid, NULL::uuid, 7549, 6029, 'THANKS', '2024-01-17T12:52:34Z'::timestamptz),
('1f4e5ba2-cffd-545d-b32e-4b0ab5932bb9'::uuid, '32f39d71-1553-5270-8605-f5d0d58da776'::uuid, 7549, 4561, 'haaaaa', '2024-02-04T06:50:41Z'::timestamptz),
('2eab9675-75fc-55af-a22a-f6229cba2d98'::uuid, NULL::uuid, 7549, 5733, 'good job', '2024-02-05T21:04:47Z'::timestamptz),
('63d76976-b32f-543c-bba0-76af2f95d6e7'::uuid, NULL::uuid, 7549, 5722, 'No Comment', '2025-01-05T10:55:15Z'::timestamptz),
('2c1bc075-736f-581f-a436-7020f2a1f3da'::uuid, NULL::uuid, 7549, 9196, 'Good 👍', '2025-08-09T05:09:19Z'::timestamptz),
('147d1786-d711-515f-bcc2-f5bcdf20c224'::uuid, NULL::uuid, 7549, 11504, '5', '2026-01-11T11:14:45Z'::timestamptz),
('0ac84ce1-a1f3-55b5-bf13-4fae16c8897a'::uuid, NULL::uuid, 7549, 11777, 'Thanks ustad', '2026-04-12T06:40:38Z'::timestamptz),
('32fa8451-a2d8-5ce4-9cfa-e25de24c4950'::uuid, NULL::uuid, 7550, 5733, 'yes', '2024-02-05T21:47:17Z'::timestamptz),
('9974cbff-c032-5fd2-a910-1bf9477ee677'::uuid, NULL::uuid, 7550, 5733, 'yes', '2024-02-05T21:47:43Z'::timestamptz),
('8c8540fb-1994-579d-bfc3-1cf9189f04be'::uuid, NULL::uuid, 7550, 6443, 'mucalimuu waxaan kaa codsanayaa ciwaanada dambe aad soo qaadan doonto haku jiraan kuwa quseeya ardayda IT and Computer science I.A Mahadsanid', '2024-10-27T13:48:49Z'::timestamptz),
('07486471-0836-504e-a444-19a8ca3149d4'::uuid, NULL::uuid, 7550, 5835, 'References-ka &amp; wax yabaha kale inad folders u sameydo ma qasabaa', '2025-02-24T14:24:56Z'::timestamptz),
('e4d214f5-62e1-5f02-bbb6-5d87dad7fcb1'::uuid, NULL::uuid, 7553, 4754, 'Masha allah', '2023-03-10T06:10:11Z'::timestamptz),
('41970ce0-2891-56b4-81f1-3672e92fcc8d'::uuid, NULL::uuid, 7553, 6299, 'Mahadsanid ustaad', '2024-05-07T14:13:31Z'::timestamptz),
('635e0998-8622-51fb-b4fa-3e0235663660'::uuid, NULL::uuid, 7553, 4877, 'Mahadsanid Ustaa', '2025-01-27T11:42:29Z'::timestamptz),
('ed48623e-e51e-59a5-ada3-4e556987e72e'::uuid, NULL::uuid, 7553, 6236, 'Mahadsanid ustaad', '2025-02-02T16:00:18Z'::timestamptz),
('21688e9a-1020-59aa-abf1-01f23e2ddfec'::uuid, NULL::uuid, 7553, 9858, 'THANKS', '2026-02-06T12:39:16Z'::timestamptz),
('63fc6d4c-0d02-5604-b5b1-68bbd8bee0e2'::uuid, NULL::uuid, 7554, 6029, 'USTAAD MAXAA DIIDAYA INAAN DHOHO 1000 AYAAN WARASTAY MAXAANBA KA DOONAYAA 286', '2024-01-21T07:50:43Z'::timestamptz),
('fbeec83b-6dc0-5269-8b61-4ef62696cb72'::uuid, '63fc6d4c-0d02-5604-b5b1-68bbd8bee0e2'::uuid, 7554, 6230, 'Mahadsanid Ustaad', '2024-04-21T18:19:00Z'::timestamptz),
('fcc5fd35-dcbb-5184-af29-5f58972d4ef5'::uuid, NULL::uuid, 7554, 6500, 'sidee u dagsan karaa', '2025-11-13T04:00:16Z'::timestamptz),
('d0705a82-7137-5f43-9da8-785e9401c356'::uuid, NULL::uuid, 7554, 11698, 'sidee u dagsan karaa template ka', '2026-03-10T10:23:03Z'::timestamptz),
('628ba370-ed99-52e3-a7d5-3949ca1c4b31'::uuid, NULL::uuid, 7556, 4954, 'hello ustaad mendeley ga linkiisa ubaahnaa?', '2023-12-12T16:10:26Z'::timestamptz),
('f7fa13a1-b5a4-5c76-abb5-bb028ddca6bb'::uuid, NULL::uuid, 7556, 6029, 'ustaad anigoo aanan soo degsan ayuuu citation ii leeyahaye', '2024-01-31T13:43:04Z'::timestamptz),
('c64d52cd-e5e3-5332-b4d3-e2aeb1d33bfe'::uuid, NULL::uuid, 7556, 5888, 'Ustaad Conceptual Fremwork Ma Reference lo sameyaa Na ?', '2024-05-19T06:31:29Z'::timestamptz),
('c0478a7b-b924-548b-97d4-449d47acbc9d'::uuid, NULL::uuid, 7556, 6443, 'Asc anigoon cited samayn biblography toos mausamaynkaraa?

iyo cite maku qori karaa gacan anoon applicationka isticmaalaynin?

mahadsanid ustaad', '2024-11-21T17:29:05Z'::timestamptz),
('e2eaa03a-2418-597a-857d-9fb48524f4c1'::uuid, NULL::uuid, 7556, 11504, '55555555555555555 well done this is the main topic of the whole book', '2026-01-13T17:50:39Z'::timestamptz),
('bba29cf8-0b42-5e16-80fa-d43f2568dad6'::uuid, NULL::uuid, 7556, 11777, 'ustaad mendeley ga book ga markaan ku koobiyo book badan baa soo gelya marka iga xaliya', '2026-05-22T12:08:55Z'::timestamptz),
('9c9692bd-e84f-5a8f-952f-f7e8d7b00d97'::uuid, NULL::uuid, 7558, 5660, 'Hello , I fully admit all these steps plz allow me go ahead to the next steps', '2024-01-06T17:09:31Z'::timestamptz),
('b110e544-154f-5973-b926-58626343b8f5'::uuid, '9c9692bd-e84f-5a8f-952f-f7e8d7b00d97'::uuid, 7558, 5660, 'Thansk go ahead', '2024-01-06T17:10:39Z'::timestamptz),
('ebc56dfd-af08-56f4-b1eb-6ab25f8840e7'::uuid, NULL::uuid, 7558, 9193, 'Thanks', '2025-05-20T12:38:59Z'::timestamptz),
('76c87b1d-34c2-591b-9de2-215889aa95cf'::uuid, NULL::uuid, 7564, 5660, 'Completed', '2024-01-06T17:32:13Z'::timestamptz),
('181d8d87-777c-5ff0-9675-7d948f93cf65'::uuid, NULL::uuid, 7564, 5655, 'completed', '2024-02-15T11:24:21Z'::timestamptz),
('6c598027-c241-513e-945a-4fb604c2329d'::uuid, NULL::uuid, 7564, 5655, 'completed', '2024-02-15T11:24:22Z'::timestamptz),
('e3e2e7c3-f383-5f0a-aea4-2a238625d737'::uuid, NULL::uuid, 7564, 6477, 'Ustaad qeybta resourcega waa halkee ma garanaaye', '2024-07-09T06:36:57Z'::timestamptz),
('1392e19c-c35c-5423-b601-c2c41593a5a6'::uuid, 'e3e2e7c3-f383-5f0a-aea4-2a238625d737'::uuid, 7564, 6443, 'bilowga markaad soo galayso ayaad arkaysaa', '2024-12-12T02:06:46Z'::timestamptz),
('acc88f90-c391-5fed-8a48-9500cdb675ae'::uuid, NULL::uuid, 7564, 6123, 'mansha allah teacher wan fahmay step by step', '2025-01-10T07:42:05Z'::timestamptz),
('41797112-bbe2-5705-9a97-bced03f344d3'::uuid, NULL::uuid, 7564, 6539, 'Thanks ustad', '2025-05-27T18:58:17Z'::timestamptz),
('076f707f-d803-50ca-b446-71cf1e9c2578'::uuid, NULL::uuid, 7564, 9209, '5', '2025-08-14T09:01:56Z'::timestamptz),
('be10bba6-207b-5828-9bc2-72ff9cb19b36'::uuid, NULL::uuid, 7564, 11698, 'resource ka intee ka helaa', '2026-03-12T10:19:41Z'::timestamptz),
('dbf8e179-4dd1-5c60-8030-eff5da0d2939'::uuid, NULL::uuid, 7565, 5660, 'Yes', '2024-01-06T18:14:13Z'::timestamptz),
('b9186203-3880-5373-a6ee-b48b1c7435ef'::uuid, NULL::uuid, 7565, 6443, 'marka macalin xeelad kale majirto maanaleedahay aan ahayn in mid mid loosoo geliyo  hhhhhhhhhhhh', '2024-12-23T11:44:03Z'::timestamptz),
('2eeb4cc9-9d97-5842-bb78-715abb405ec1'::uuid, NULL::uuid, 7565, 10291, 'Thankyou sir', '2025-11-29T05:59:58Z'::timestamptz),
('f65fe137-70ec-5ceb-9a56-f18c13b17c33'::uuid, NULL::uuid, 7567, 5518, 'ustad mean iyo standard deviation nogu soo dar insha allah', '2023-10-09T08:05:37Z'::timestamptz),
('aeb5a541-b9d2-5942-b6a6-ee2cb69baef1'::uuid, 'f65fe137-70ec-5ceb-9a56-f18c13b17c33'::uuid, 7567, 3, 'Courseka applied Descriptive statistics ayaad ka heli donntaa insha allah', '2023-10-13T07:29:34Z'::timestamptz),
('6bab75d3-d3ef-546a-9d94-25cf6f611121'::uuid, NULL::uuid, 7567, 6931, 'ustaad su,aalaha objectives ka ah sidee udhistay', '2025-05-28T14:24:15Z'::timestamptz),
('c965be8c-8248-576d-8fa2-515bb82d587c'::uuid, NULL::uuid, 7568, 5460, 'Done', '2024-02-27T08:03:55Z'::timestamptz),
('f23a9239-8f5d-5d77-9af8-ca69cc025fc5'::uuid, NULL::uuid, 7570, 11020, 'Asc ustaad in DV iyo IV lis barbardhigo qasab miyaa mase Toos ah ayaan u analysis gareen karaa', '2025-10-18T13:51:19Z'::timestamptz),
('9d657004-dbde-5215-a4e3-ffcda39bb17a'::uuid, NULL::uuid, 7570, 11020, 'Aniga oo aan xiriirka aan radin Toos ma,u   analysis gareen karaa', '2025-10-18T13:54:55Z'::timestamptz),
('fe7dcb8c-73d8-584a-a223-69e9dc7f7f3b'::uuid, NULL::uuid, 7572, 5660, 'Yes', '2024-02-05T16:37:32Z'::timestamptz),
('44c0ef94-302c-5cb5-b257-d6168e19997d'::uuid, NULL::uuid, 7576, 5518, 'ustad mean iyo standard deviation nogu soo dara aad ayad u mahadsan tahay', '2023-09-07T13:51:35Z'::timestamptz),
('78265dc2-936b-5fb0-957d-62137d7b9a03'::uuid, '44c0ef94-302c-5cb5-b257-d6168e19997d'::uuid, 7576, 5888, 'sxp Mahamed Waa Course kale Inaad gadataa ku Wngsn', '2024-05-01T13:55:10Z'::timestamptz),
('7490a309-e315-51ad-9cfe-cd7f2e0691ab'::uuid, NULL::uuid, 7580, 5888, 'Abastract Halkee Laga Sameyaa Marka ustaad', '2024-05-21T03:20:52Z'::timestamptz),
('4c39115e-97e1-56c2-a8ab-33e93ae6e5f6'::uuid, NULL::uuid, 7580, 9193, 'well detailed', '2025-10-08T13:44:13Z'::timestamptz),
('54095256-f8fe-5a25-abf1-d3c78998ec13'::uuid, NULL::uuid, 7582, 5516, 'Well done', '2023-12-11T20:30:36Z'::timestamptz),
('ba8524ea-b462-5f86-8256-19d611151b82'::uuid, NULL::uuid, 7582, 6443, 'Macalin waxaan idinku darsan lahaa in ardayda loosoo iibiyo user daan ookale iyo software-da kale aan idinka gadano xitaa', '2025-01-14T00:09:19Z'::timestamptz),
('48cfb074-e07c-5403-ae81-39b63a77bcf4'::uuid, NULL::uuid, 7582, 11020, 'Asc ustaad ka waran haddii  aan qoral ka soo qaato AI ka dibne aan ku sàmeeyo paraphrasing waa okay sow, ma,ahan', '2025-10-22T19:28:03Z'::timestamptz),
('af19046c-a808-5338-89f6-ed5f6679e459'::uuid, NULL::uuid, 7584, 5604, 'thank you my dear teacher and i wish you bright future insha Allah.', '2023-12-07T06:28:19Z'::timestamptz),
('ca08faaa-609d-5578-8258-eab246ed47ec'::uuid, NULL::uuid, 7584, 5516, 'Thanks for your cooperation &amp; support', '2024-01-25T07:57:41Z'::timestamptz),
('9af407b8-19aa-5de7-b443-f4252517190d'::uuid, NULL::uuid, 7584, 5990, 'mahadsnid eng walanwal', '2024-07-21T19:18:04Z'::timestamptz),
('c35ea75a-0cc0-522c-8a8f-a48f110eecae'::uuid, NULL::uuid, 7584, 6465, 'Teacher Walanwal, thank you for the research that we have benefited from you. It will be useful for the society and ourselves, God willing.', '2024-08-11T10:31:26Z'::timestamptz),
('4fd2491f-d442-56ea-afbe-5e01ef77213c'::uuid, 'c35ea75a-0cc0-522c-8a8f-a48f110eecae'::uuid, 7584, 1, 'thanks

waxaan rajeynaa ustaad-ka Inaad Review u sameyso kuna qiimeyso 1 - 5 mahadsanid', '2024-08-11T12:08:54Z'::timestamptz),
('b8bc5b16-87b1-5a61-8337-3ecc12e2e296'::uuid, NULL::uuid, 7584, 6443, 'ENG walanwaal aadbaad umahadsantahay runtii kaliya reserch kaama faaidin sida loodiyaariyo sidookale xirfado kale oo dheeraad ah ayaan kaa faaiday aadbaad umahadsantahat', '2025-01-15T18:17:19Z'::timestamptz),
('6ed7ea54-fbb8-5f95-a6ec-9f2d1d0aa599'::uuid, NULL::uuid, 7584, 6743, 'Many thanks our teacher walanwal.
really this course its useful course me and my collogues Jazkallah', '2025-02-07T16:05:53Z'::timestamptz),
('478f36e9-dbc0-5ec3-8db0-aaeeaf038e44'::uuid, NULL::uuid, 7584, 8989, 'Aad iyo aad baad u mahadsan tahay barre sare Eng. Abdinour', '2025-03-18T07:40:29Z'::timestamptz),
('28bf6744-f7e1-565c-9830-e986ac28f932'::uuid, NULL::uuid, 7584, 7108, 'thank you', '2025-08-12T09:11:49Z'::timestamptz),
('cb97b6cc-26cd-5ac3-9a95-6f3285e11ac1'::uuid, NULL::uuid, 7584, 9201, 'Mahadsanid Ustaad Eng Walanwal iyo laambad', '2025-08-30T02:55:49Z'::timestamptz),
('d7ca21db-5e88-5e13-9c1c-ede44b82e9f7'::uuid, NULL::uuid, 7584, 11314, 'Mahadsanid Eng. Walanwal', '2025-12-29T14:17:18Z'::timestamptz),
('2d901746-c89e-5d47-9e37-1220975c7e12'::uuid, NULL::uuid, 7584, 11223, 'Thank you, sir.', '2026-02-03T12:16:00Z'::timestamptz),
('b4ba0762-b327-523a-8d11-2cc2a3285869'::uuid, NULL::uuid, 7984, 8807, 'great', '2025-04-30T06:34:51Z'::timestamptz),
('91977ab3-a9c0-5d51-bd09-bffd1ff63fb2'::uuid, NULL::uuid, 7988, 6898, 'Firstly thanks to allah, then to the honourable teacher 
Mr.Abdinuur Abukar Ahmed and Mr. Duran Hajji Yasin Abdi as well as Banadir Research Center moreover to the lambad e.learning.
According to my understanding the study learning this is the Summary of that:
1. Project professional certificate 
2. Project management level: Basic, intermediate and Advance.
3. Course contents: which are ten sections.mainly 49 processes ,project Management book, Problem solving tree, and Business environment, in addition to the course material edition  which are both 6 and 7.
Finally, agile project approach .', '2024-09-01T10:35:14Z'::timestamptz),
('0a145798-fb14-5e0c-a3c9-bf1a78daa6d1'::uuid, NULL::uuid, 7988, 7022, 'Wuu ii shaqeeyey', '2024-09-09T12:52:14Z'::timestamptz),
('b0770abd-b47c-5f46-bd5d-6c568d476f54'::uuid, NULL::uuid, 7988, 7036, 'Waan dhameestey mahadsanid ustaad', '2024-09-09T17:59:44Z'::timestamptz),
('16bcf368-e7f8-5fce-a0d6-005ef75eeabb'::uuid, NULL::uuid, 7988, 7039, 'Wuu ii shaqeeyay team laambad waa ku mahdsantihiin wada shaqeentiina', '2024-09-10T14:39:10Z'::timestamptz),
('125c050a-edd7-5c0f-9bc0-a2e427be8eab'::uuid, '16bcf368-e7f8-5fce-a0d6-005ef75eeabb'::uuid, 7988, 7018, 'Waan dhameestey mahadsanid ustaad', '2024-09-14T06:56:09Z'::timestamptz),
('8267b817-b9de-5500-86da-aae9ab0a8317'::uuid, NULL::uuid, 7988, 7137, 'Asc 
Waad mahadsantihiin 
Team ka aqoonyahanka dhalinta ah ee lambada 
Thanks more', '2024-10-01T16:46:35Z'::timestamptz),
('bb7cac9b-d40b-5eaa-8bbe-ff47b80950a4'::uuid, NULL::uuid, 8264, 4851, 'Sources maxaa lagawadaa', '2023-02-18T12:33:14Z'::timestamptz),
('7a75a9de-7734-5ca4-a836-e16a6a27a0be'::uuid, 'bb7cac9b-d40b-5eaa-8bbe-ff47b80950a4'::uuid, 8264, 3, 'Walal Resource ama Course Material waxaa loola jeedaaa Casharada oo Notes ah sida PPT iyo Documents', '2023-02-20T13:43:01Z'::timestamptz),
('6d4531c7-669f-5cd4-9d40-4d2d0b8c6cb9'::uuid, NULL::uuid, 8264, 6168, 'what is difference between computerizing online and computerizing account on desktop', '2025-11-13T14:28:50Z'::timestamptz),
('b9200c16-9d7f-5664-ba13-636d43a89c40'::uuid, NULL::uuid, 8271, 4913, 'Masha allah', '2023-04-25T10:50:32Z'::timestamptz),
('2fc81d47-037a-5971-802f-39017e7de42c'::uuid, NULL::uuid, 8271, 5595, 'its good explanation lecture', '2023-06-25T12:38:16Z'::timestamptz),
('56837f1f-32e7-5271-ad39-14a132fd59ef'::uuid, NULL::uuid, 8271, 8968, 'utaad cash equivalents iyo Marketable securities maxay ku kla duwan yihiin', '2025-02-13T15:48:51Z'::timestamptz),
('bc1c2e9f-b8cc-5097-b0dd-81c77e99113b'::uuid, NULL::uuid, 8277, 5829, 'Good Job', '2024-03-01T13:22:18Z'::timestamptz),
('2bd6d1c9-4f0d-5bbd-b913-9a12d0086d22'::uuid, NULL::uuid, 8305, 6135, 'Best', '2025-04-14T07:41:45Z'::timestamptz),
('0b1571a9-ca9c-5929-a2d8-ffed5462b623'::uuid, NULL::uuid, 8308, 9046, 'Ustaad supplier iyo payable isku mid miyaa?', '2025-03-14T10:52:22Z'::timestamptz),
('8a5bdf60-1a99-5d04-b0f6-83cd4d6109ee'::uuid, NULL::uuid, 8342, 5595, 'Casharkaa si can uma fahmin 

Waxaan u malaynayey Inaad Account ku xirtid Acc online ah

laakiin Sharaxaad Kaliya waaye', '2023-07-03T13:01:27Z'::timestamptz),
('16a28442-9810-5347-900e-22cbf6596206'::uuid, NULL::uuid, 8370, 5652, 'Maasha Allah ustaad Eebe ha ku ha fido Waxa kale rajeynaa in aad ku soo dari doontaan courses kan : Networking, Quickbook for NGO''s,Vedio Editing iyo waxa kale aad ku dari kartaan! Mahadsanidiin Team Benaadir.', '2023-08-06T12:28:09Z'::timestamptz),
('3a60fd98-7772-5c81-8479-1cf0b8e18d78'::uuid, NULL::uuid, 8904, 5442, 'This is interesting course I have learned section', '2023-05-04T14:15:17Z'::timestamptz),
('777a3001-69ed-55cc-b7bb-8737cc2434f0'::uuid, '3a60fd98-7772-5c81-8479-1cf0b8e18d78'::uuid, 8904, 5442, 'Section one', '2023-05-04T14:15:34Z'::timestamptz),
('03ee70b7-dc41-5dad-aea0-805e4045cc5b'::uuid, NULL::uuid, 8904, 4938, 'Ustaad so dhowayn taada way badaty', '2023-07-14T20:02:36Z'::timestamptz),
('7294fd6f-7f55-5241-bc5f-079a43431a98'::uuid, NULL::uuid, 8904, 4938, 'Si fcn Ayaad u sharaxaysaa', '2023-07-14T20:03:17Z'::timestamptz),
('ad1157bf-4e4c-5bea-a55b-d84128b8ce3a'::uuid, NULL::uuid, 8904, 6932, 'Hafiid wax baro hhhhh', '2024-09-19T23:41:57Z'::timestamptz),
('75bc2899-4ada-56cc-bdcb-28235a6bdb61'::uuid, NULL::uuid, 8904, 7099, 'Fiicnaan laheyd manufacturing iyo service and marchandising and non profit in aad nagu barto course kan', '2024-10-16T06:17:05Z'::timestamptz),
('e09c1a8f-7ae3-58dd-aa3c-066d3d863fc7'::uuid, NULL::uuid, 8905, 5470, 'Very teacher', '2023-05-16T05:48:10Z'::timestamptz),
('c54cc91d-1507-54ca-9d46-bef628718f3d'::uuid, NULL::uuid, 8907, 5240, 'Xagee laheli karaa casharadaan iyagoo soft ahaan', '2023-05-05T08:56:19Z'::timestamptz),
('713399bd-9ba9-5b59-b0d2-e68aaf0dd074'::uuid, 'c54cc91d-1507-54ca-9d46-bef628718f3d'::uuid, 8907, 3, 'Walalcasharka 3aadee Resource ka ayaadkadaawan kartaaa', '2023-05-12T03:18:34Z'::timestamptz),
('740cab19-fcaa-56b0-a2ee-4187ee4b88c8'::uuid, NULL::uuid, 8907, 11208, 'Si Ana u copy dhaho sage ka Helaa cashrka ok soft ah ,..', '2025-10-20T07:34:58Z'::timestamptz),
('7ddc2515-8253-572f-8f8e-83510ac2029b'::uuid, NULL::uuid, 8908, 5442, 'xagee ka helayaa link ustaad si,aaan ula soo dago soft ware
Thanks', '2023-05-04T14:37:32Z'::timestamptz),
('23bd5981-5365-553d-b923-27b67cbe422e'::uuid, NULL::uuid, 8908, 5465, 'Asc ustaad lease agreement', '2023-05-31T09:11:54Z'::timestamptz),
('956a565c-694a-53db-bca3-70fe373de254'::uuid, NULL::uuid, 8908, 6424, 'license iyo product intee ka helaa mamule', '2024-05-26T13:40:03Z'::timestamptz),
('2e1b57ce-2fbb-55af-ba18-07eb2d67592b'::uuid, '7ddc2515-8253-572f-8f8e-83510ac2029b'::uuid, 8908, 4834, 'Asc ustad inteen ka helaa product iyo licensiga??', '2024-06-19T18:56:57Z'::timestamptz),
('cc06a22c-259f-5a92-9429-fa34e1750bb4'::uuid, NULL::uuid, 8908, 5849, 'fadlan igu cawiya license and product', '2024-06-27T09:56:04Z'::timestamptz),
('0a0d4862-6ebd-597e-b89b-128245d00f6e'::uuid, NULL::uuid, 8908, 5297, 'fadlan igu cawiya license and product', '2024-10-22T10:23:19Z'::timestamptz),
('2f22b583-6282-535d-ba5e-128dc9fc378a'::uuid, NULL::uuid, 8908, 5852, 'Please can i get the license product', '2025-06-07T06:00:43Z'::timestamptz),
('438d2037-f763-5df4-8223-8e2214d4d444'::uuid, NULL::uuid, 8908, 5852, 'hi', '2025-06-07T06:06:41Z'::timestamptz),
('cd1ea74f-99b2-5752-95c8-b62c728ea081'::uuid, NULL::uuid, 8908, 7197, 'Ustaad,license iyo product halkeen ka heli karaa', '2025-09-28T10:46:12Z'::timestamptz),
('3740a470-2acc-558a-ba1b-a593f8022b2c'::uuid, '7ddc2515-8253-572f-8f8e-83510ac2029b'::uuid, 8908, 6123, 'license  and product numbers meeyeh', '2026-03-11T11:35:27Z'::timestamptz),
('bf3f8b95-b08f-550b-8148-5f772034a9b3'::uuid, NULL::uuid, 8908, 6123, 'license iyo product iso dir', '2026-03-12T13:53:34Z'::timestamptz),
('3d1fc2da-1773-59da-a723-0d44f2765a3e'::uuid, NULL::uuid, 8909, 4938, 'Mashaa Allaah Allaha juy sharfo ustaad', '2023-07-14T20:23:23Z'::timestamptz),
('696d43b6-9ce3-58d9-b229-fb58b5453559'::uuid, NULL::uuid, 8909, 4938, 'Ustaad Marka aad Soo Fureyso Existing Company 
Si cusub ayuu Isu furaya
Side u xaliya', '2023-07-26T19:20:00Z'::timestamptz),
('731967a6-3013-59c6-b952-1252f8382fc9'::uuid, NULL::uuid, 8915, 5470, 'try it', '2023-07-18T08:47:04Z'::timestamptz),
('98430fb7-d003-586e-b727-350e4aa3fcf5'::uuid, NULL::uuid, 8922, 4938, 'Ustaad hadaan  hada iskabdhaafo  inaan buux buuxiuo account preference
Ka dib markaan company dhiso masoo Buuxin karaa', '2023-07-26T11:35:52Z'::timestamptz),
('92702b5f-457c-59af-bbe4-e0111bd9b582'::uuid, NULL::uuid, 8923, 5984, 'Advanced inventory setting  ma 
active gareysna ustaad sidee loo active gareenayaa', '2023-12-16T03:48:15Z'::timestamptz),
('46c34fd1-b815-5de8-b750-c0ead0698cae'::uuid, NULL::uuid, 8935, 4938, 'Faaido badan ayaan ka helay Runtii Course kan', '2023-07-27T12:38:09Z'::timestamptz),
('de15576b-972a-56a8-bd72-a939eb679341'::uuid, NULL::uuid, 8938, 5606, 'cashirka 7', '2023-07-20T07:38:08Z'::timestamptz),
('730a3e84-45d0-5a75-aba5-01cea623ec97'::uuid, NULL::uuid, 8939, 4938, 'Ustaad Badalaada waa Uu diidan yahay', '2023-07-27T13:33:07Z'::timestamptz),
('76645a1f-f351-5ef5-a316-3fd75a2a5f73'::uuid, NULL::uuid, 8939, 4938, 'Editing user wuu iga diidan yahay', '2023-07-27T13:33:33Z'::timestamptz),
('d5d71474-797c-5f56-89e5-5f19444640e1'::uuid, NULL::uuid, 8945, 11208, 'Ustaad daily expenseska an isticmaalo ma record greyn karaa mise wa inaa excel ku diyarsado oo xiliga xisaab xirka aan halkan galiyo', '2025-12-15T16:17:06Z'::timestamptz),
('76ed4dd0-eece-541f-91c7-42c12d299ec0'::uuid, NULL::uuid, 8983, 6717, 'macalinka casharadu uma diyaarsano dhanka sharaxaadiisa tusaale hada muuqaalkan enter bills against inventory wax uu sharaxay majiraan, accounting entrary marka laga hadlayana waa itusoo itaabsii natijada trasaction walba oo dhaca waxay ahayd macalin ku inuu marku qabto aado reportka  ama balance sheet ama income statement ga ama owners equity ga, ama cashflow ga, lkn macalinka waxaa kamuuqatta markuu sharaxayo inuuna u diyaarsanayn sida uu wax ooga kala fagfakan hayo iyo sida marka uu wax iska dhax galo uu u odhan hayo waxaasi macna male halka uu iska soo diyaarin lahaa oo maadama uu course iibin hayo uu isa soo diyaarin lahaa Thank you', '2024-08-21T00:59:37Z'::timestamptz),
('b96c4c7d-e281-5215-8737-30e194afcb6b'::uuid, NULL::uuid, 9022, 5870, '3/5', '2025-01-27T05:45:45Z'::timestamptz),
('2c8abe01-1dbc-50ee-985e-379767574064'::uuid, NULL::uuid, 9022, 9567, '5%', '2025-12-07T14:57:17Z'::timestamptz),
('6db5f828-ddde-5758-a6ae-cfbdad8367e0'::uuid, NULL::uuid, 9022, 11666, '5%', '2026-04-08T05:04:38Z'::timestamptz),
('6c8bf7fd-fdfc-50ac-9133-f63915b63ae7'::uuid, NULL::uuid, 9219, 7197, 'Ustaad Abdi nor,Quickbook desktop resources ma aragno ee halkeen ka heli karnaa', '2025-09-28T10:04:07Z'::timestamptz),
('cd63863f-5e40-5807-bf9c-a8dcc8502eec'::uuid, NULL::uuid, 9357, 4921, 'ustaad side ula dagaa excel datada', '2023-05-01T17:02:23Z'::timestamptz),
('ab658320-c245-5f5c-872a-467821a1ddd1'::uuid, NULL::uuid, 9358, 6175, 'i need link to use this vedio', '2024-02-10T10:28:27Z'::timestamptz),
('8feda221-87a2-523e-a7d2-bec505777473'::uuid, NULL::uuid, 9359, 6175, 'serial number where i get it plz answer my questions', '2024-02-10T11:09:02Z'::timestamptz),
('03b9a6b7-9c83-5a69-a672-a06e0815c15a'::uuid, NULL::uuid, 9364, 6175, 'ustdi passworka wa isticmali kartaa ee re-enter password ina markle galiso ka ilawdy.', '2024-02-12T08:45:52Z'::timestamptz),
('9c8af979-ee34-5cb1-bc60-4a873f5ee636'::uuid, NULL::uuid, 9374, 6175, 'wuu ii remove garesmay ani alx wxu diida kuwa default awal u yaaleen in la remove gareyo lkn mida aburty wuu remove garesma.', '2024-02-13T11:30:38Z'::timestamptz),
('0a040028-6fa6-5601-a492-83739706be9a'::uuid, NULL::uuid, 9428, 5538, 'Aad iyo aad ayaad u mahadsantahay Ustaad Omar Allaaha kaa abaal mariyo dadaalkaada.', '2023-07-12T06:07:43Z'::timestamptz),
('ba039c9e-2e07-563b-a1b0-453d0e826b81'::uuid, NULL::uuid, 9673, 7255, 'Ustaad course sage50 qeybta  resources wax maka ku jiraan maxaa dhacay', '2025-05-08T09:31:32Z'::timestamptz),
('ede553bb-77a3-5f81-83cb-b7cfc5b5ec46'::uuid, NULL::uuid, 9776, 4871, 'Bilkheyr abdi cumar', '2023-03-14T13:40:34Z'::timestamptz),
('c7260bd2-1db1-5810-a421-9e349b11b2ce'::uuid, NULL::uuid, 9776, 5022, 'Done', '2023-04-06T18:49:03Z'::timestamptz),
('fe7fca0d-5572-507f-a167-c60b1c214230'::uuid, NULL::uuid, 9776, 5152, 'Got it thanks', '2023-04-07T14:03:40Z'::timestamptz),
('d41ab13e-eba1-50de-af66-db9b7779fb1c'::uuid, NULL::uuid, 9776, 5174, 'Masha Allah waaye doctor', '2023-04-07T20:30:04Z'::timestamptz),
('a8195a8d-ce01-5ed6-b8db-406fb4214171'::uuid, NULL::uuid, 9776, 5076, 'Thanks', '2023-04-08T13:12:02Z'::timestamptz),
('c024de33-cedc-5c13-9eb4-bedccf8807d9'::uuid, NULL::uuid, 9776, 5119, 'Video mafurmayo yaa igudhama ?
Wuxu idhahaya 
Error
Video not ready for this device. Please try a different browser.', '2023-04-10T08:27:59Z'::timestamptz),
('575bc3d8-dd34-5b73-9162-7a65c0eaa93e'::uuid, 'c024de33-cedc-5c13-9eb4-bedccf8807d9'::uuid, 9776, 3, 'Fadlan isticmaal browserka midka duwan', '2023-04-10T08:43:14Z'::timestamptz),
('cc7257ac-5aad-501b-9c05-e8ed39cb405c'::uuid, NULL::uuid, 9776, 6209, 'Wcs', '2024-02-12T21:18:56Z'::timestamptz),
('0e5ad80c-513a-5a3f-9f29-2bf1449e4b40'::uuid, NULL::uuid, 9776, 6240, 'Safari browser ku soo galay maxaa qaldan waa uu wareeganayaa', '2024-03-13T07:51:52Z'::timestamptz),
('a6c3a6df-82d3-5407-8731-79fd7a442f42'::uuid, '0e5ad80c-513a-5a3f-9f29-2bf1449e4b40'::uuid, 9776, 3, 'Walal inala so xarir ama xafiskena imaaw waa qasab wu shaqaynayaaaa', '2024-03-13T12:53:52Z'::timestamptz),
('52deb374-1eb5-57a7-b029-f05d79f63027'::uuid, NULL::uuid, 9776, 6436, 'Mar walba oo casharka dhammaado, oon rabo casharka kale inaan u gudbo, wuxuu ileeyahay "Get back and complete"', '2024-06-19T06:57:40Z'::timestamptz),
('a361bca9-626a-53aa-84f7-af3f78fda6bc'::uuid, '52deb374-1eb5-57a7-b029-f05d79f63027'::uuid, 9776, 1, 'Waa inaaad marck as Complete dhahdo', '2024-06-19T13:42:09Z'::timestamptz),
('63ecc294-9f49-52d6-b86b-a6ade61891ea'::uuid, NULL::uuid, 9776, 8458, 'Thanks', '2024-12-14T08:22:59Z'::timestamptz),
('31304e37-cca6-5b90-b92f-3ca5201e0dc8'::uuid, NULL::uuid, 9776, 10225, 'Ok', '2025-07-13T07:32:15Z'::timestamptz),
('8a008417-358f-5a2e-b616-d4fff7f537ea'::uuid, '31304e37-cca6-5b90-b92f-3ca5201e0dc8'::uuid, 9776, 10197, 'Casharadu waa kookooban yihiin', '2025-07-13T08:17:14Z'::timestamptz),
('33f4c14a-5482-5062-bcbf-be51b58db535'::uuid, NULL::uuid, 9776, 10205, 'Ok', '2025-07-13T09:18:49Z'::timestamptz),
('1884947f-e39e-5e47-8e0a-a67066cf3ddc'::uuid, NULL::uuid, 9936, 8421, 'Ustaad  cashar kakaleloo gudbikaro maxaa waaye', '2024-12-03T08:47:25Z'::timestamptz),
('d3b3b8c8-4a1c-50a4-9f81-880c3a5e187d'::uuid, NULL::uuid, 9936, 12074, 'Way fcnaa lahayd hadiii waxa muhiimka uun la Soo koobo', '2026-08-17T05:20:19Z'::timestamptz),
('88b8d0ee-4940-5bcb-aada-7383ddd45827'::uuid, NULL::uuid, 9938, 2036, 'Error', '2024-01-29T22:02:53Z'::timestamptz),
('2e593616-ef55-56db-8685-580c68577a81'::uuid, NULL::uuid, 9941, 6871, 'Mxaa qaldan waxa shegesid ma qornee', '2025-08-08T07:09:13Z'::timestamptz),
('b14c2e2c-47d2-5ff0-bdc3-57dda0a1c613'::uuid, NULL::uuid, 9942, 5550, 'Thank you teacher', '2024-01-20T04:25:13Z'::timestamptz),
('8f00ab44-b4a5-5f60-b8aa-1129fa7ef3ab'::uuid, NULL::uuid, 9942, 5550, 'Ustaad haddii aan ubaahdo in aan la soodago casharada accounting two ma iga yeelayo oo ma uusan lahan wax documents ah sida accounting one oo kale', '2024-01-20T04:26:39Z'::timestamptz),
('c29aaa44-a657-59ec-9d20-531b2c643bd8'::uuid, NULL::uuid, 9942, 5550, 'Maxaan sameeyaa markaa?', '2024-01-20T04:27:02Z'::timestamptz),
('7ae71405-564b-5cef-86e2-e2e2d09820f3'::uuid, NULL::uuid, 10068, 4931, 'Thanks Mwalimu. 
I have understood well', '2023-03-29T07:57:35Z'::timestamptz),
('d1c735d7-af8c-52f7-be6d-109cc83f1956'::uuid, NULL::uuid, 10068, 5455, 'What is accounting?
Types of accounting?', '2023-05-07T12:07:27Z'::timestamptz),
('f0e3d2a7-7097-5c21-9a54-70e38a478cb1'::uuid, NULL::uuid, 10068, 5605, 'thanks alot for your efforts to support and support our  financial needs', '2023-06-26T09:58:42Z'::timestamptz),
('ae09d925-aaa2-5958-8bc0-717de8a5ccfb'::uuid, NULL::uuid, 10068, 5983, 'Thanks ustaad', '2023-12-11T08:08:55Z'::timestamptz),
('d0e6014a-13c3-59d9-87ca-5520d88a8cb2'::uuid, NULL::uuid, 10068, 6293, 'Mahadsanid Ustaad
Know the numbere qeyb kamid ah casharka oo isoo jiidatey', '2024-04-01T09:14:26Z'::timestamptz),
('a52dde67-2ec6-57bc-a10a-903686d21588'::uuid, NULL::uuid, 10068, 6341, 'thanks, a lot of teachers', '2024-04-17T17:15:52Z'::timestamptz),
('cc3b587f-970f-5d95-9e36-df6489e428b4'::uuid, NULL::uuid, 10068, 6351, 'Completed', '2024-04-26T09:01:08Z'::timestamptz),
('b69188ad-8c32-5cd2-a82e-0bc2e5c2ddd2'::uuid, NULL::uuid, 10068, 6451, 'Cabdi raxmaan cali xasan', '2024-06-04T09:59:42Z'::timestamptz),
('73e3f1b9-37bd-5fc6-874d-3eb24ace0608'::uuid, NULL::uuid, 10068, 6945, 'Well done.', '2024-09-07T08:27:58Z'::timestamptz),
('9525016a-a842-518c-a02a-7276858667dc'::uuid, NULL::uuid, 10068, 8495, 'Waxaa la rabay in ay si fcn U diyaarsanaato Macalinka uu Tusaalooyin soo Qaado si ay ardayga Baranaayo uu ugu dhiirto ugana Faaideysto.


Waxay ahaa ltaba waa Sababta Free looga dhigay.
Waa in ay Jacbur 

wax waan ka Fahmay lkn waxaan rabaa sidaan si ka fcn in loo dhigo.mahadsadiin', '2024-12-09T18:48:06Z'::timestamptz),
('34c09d1f-ee0c-5690-afeb-6e2db81115a1'::uuid, NULL::uuid, 10070, 4931, 'Alright', '2023-03-29T09:21:47Z'::timestamptz),
('204848b7-5acd-54ce-a40c-e4fc7dc6b8df'::uuid, NULL::uuid, 10070, 5605, 'wcs thanks alot', '2023-06-26T11:08:38Z'::timestamptz),
('4d6b3fa7-ab98-545e-8fd4-db64e1f2eeb4'::uuid, NULL::uuid, 10070, 6293, 'Wax badan ka fahmey 
Mahadsanid Ustaad', '2024-04-01T10:24:02Z'::timestamptz),
('b2774af5-d766-5508-8f95-e3ef89dbd7d7'::uuid, NULL::uuid, 10071, 4931, 'Thanks', '2023-03-29T09:34:09Z'::timestamptz),
('68c1a152-dfc5-55c0-97a9-64ac3636a6bd'::uuid, NULL::uuid, 10071, 5974, 'Tnks', '2023-12-09T09:58:14Z'::timestamptz),
('06a479c0-d7a7-5439-9089-aa5d0c828824'::uuid, NULL::uuid, 10071, 5668, 'Accounting cycle aaway kuma jiro coursekee', '2025-06-03T09:56:06Z'::timestamptz),
('434392e8-1479-55cd-b2be-1e515c0334f9'::uuid, NULL::uuid, 10074, 4931, 'I am thanking to my teacher', '2023-03-29T18:25:42Z'::timestamptz),
('4b8c6bbc-5640-5249-9688-96028c558089'::uuid, NULL::uuid, 10074, 6640, 'Thanks Teacher for your good Explanation', '2024-07-16T11:17:24Z'::timestamptz),
('d6df4708-05c3-56c7-8159-284de902596d'::uuid, NULL::uuid, 10075, 4931, 'Thanks', '2023-03-29T18:31:05Z'::timestamptz),
('9d8376cc-62c9-5664-93c2-e7bfc02bfb8a'::uuid, NULL::uuid, 10075, 5605, 'thanks alot', '2023-06-30T06:42:37Z'::timestamptz),
('bde8ad91-4238-516c-9cd3-7bc185545ceb'::uuid, NULL::uuid, 10076, 4931, 'Mashallah', '2023-03-29T18:36:39Z'::timestamptz),
('1ff17497-8bb4-5a3e-a182-0b185c861069'::uuid, NULL::uuid, 10077, 6570, 'Thanks alot my teacher', '2024-07-05T12:19:41Z'::timestamptz),
('e45a63a1-b01b-5f35-bb51-723e7294658b'::uuid, NULL::uuid, 10078, 4931, 'Bravo', '2023-03-29T18:57:16Z'::timestamptz),
('2a2ec701-f2cf-5e37-b3cf-8aee0ebe975f'::uuid, NULL::uuid, 10078, 5550, 'About two minutes of silence precedes the lesson.
It''s nice to cut those extra minutes.

Qiyaastii laba daqiiqo oo aamusnaan ah ayaa ka horreeya casharka.
Way fiicantahay in la gooyo daqiiqadahaas dheeriga ah', '2023-07-13T03:50:10Z'::timestamptz),
('cce49b60-a9c6-5438-914d-d36f0e6ac0dd'::uuid, '2a2ec701-f2cf-5e37-b3cf-8aee0ebe975f'::uuid, 10078, 3, 'Ustaad Cashir gooniya miyaa ka hadlaysaa mise Guud ahaan Muqaalada ayaa Daqiiqado dheriya ku jiran', '2023-07-31T15:10:19Z'::timestamptz),
('67f76310-4192-5add-90eb-999a6c4d9d36'::uuid, NULL::uuid, 10079, 4931, 'Thanks', '2023-03-30T02:48:58Z'::timestamptz),
('d2b9e98b-46a4-59a6-aae5-7461cd4c4a72'::uuid, NULL::uuid, 10080, 4931, 'Thanks too', '2023-03-30T02:51:50Z'::timestamptz),
('2dbb34dd-ebd5-5af5-bb03-afff062cb868'::uuid, NULL::uuid, 10081, 4931, 'You too b', '2023-03-30T02:55:06Z'::timestamptz),
('437257ce-19c4-5c12-b185-24960222b332'::uuid, NULL::uuid, 10081, 5550, 'Ok', '2023-08-12T02:33:16Z'::timestamptz),
('e20cadcf-ea8c-5aaa-a8f5-39a82c4083fb'::uuid, NULL::uuid, 10082, 4931, 'Thanks', '2023-03-30T03:04:18Z'::timestamptz),
('99b67ad1-8483-5e16-b9c1-564d7a68a184'::uuid, NULL::uuid, 10082, 4931, 'Thanks', '2023-03-30T17:00:39Z'::timestamptz),
('44e096e4-7677-50da-9442-8b0bbdc3597a'::uuid, NULL::uuid, 10083, 4931, 'Thanks', '2023-03-30T17:02:17Z'::timestamptz),
('d4d519db-15f1-5c42-bfd2-e606577c0b5c'::uuid, NULL::uuid, 10084, 4931, 'Thanks', '2023-03-30T17:14:36Z'::timestamptz),
('b55d1d41-e35b-5e68-98cc-402f510b1d76'::uuid, NULL::uuid, 10084, 5331, 'Asc ustaad waxaan ku waydiin  casharada oo Ducement ah ma helin ama  ama PDf ah si aan u akhristo ustaad. 

Mahad sanid', '2024-09-08T15:48:42Z'::timestamptz),
('4b7641df-618f-50d9-bced-0c95f7f7bad4'::uuid, NULL::uuid, 10085, 4931, 'Thanks', '2023-03-30T17:21:55Z'::timestamptz),
('5df5b69e-7b01-57e1-a041-150d81950ebb'::uuid, NULL::uuid, 10086, 4931, 'Bravo mwalimu', '2023-03-30T17:26:25Z'::timestamptz),
('2cdcb3cc-cf7f-5945-a0d5-0d373d9a239e'::uuid, NULL::uuid, 10087, 6624, 'waa maxay current assests and non-current assests?  majiraa tusaale cad oo muujinaaya farqiga udhexeya labadaba', '2024-07-19T04:22:07Z'::timestamptz),
('6fb8416f-daec-5d80-bf00-2fedfceda0bc'::uuid, NULL::uuid, 10088, 5569, 'hello', '2023-06-25T05:49:46Z'::timestamptz),
('78b39d7e-e17c-5d1b-92ad-d780837abb97'::uuid, NULL::uuid, 10092, 5550, 'Rent, electricity 
Waan gartay balse
Actual ku maxaa uu noqon karaa account ahaan?', '2024-01-13T03:53:50Z'::timestamptz),
('fce974f1-43c6-5d69-bef1-a22b4ceac9f6'::uuid, NULL::uuid, 10093, 4931, 'Thanks Mwalimu', '2023-03-30T18:00:19Z'::timestamptz),
('9f50acf6-777b-5cba-8a8d-7d55a117440f'::uuid, NULL::uuid, 10100, 6060, 'chapterskii waa gaba gabo coursedii dhanna theory  weeye ee see wax ujiraan presentation camalaa nooga dhigtay wixiii', '2024-07-17T18:55:01Z'::timestamptz),
('61c8c248-3c2a-57d0-9117-6b4deb267f71'::uuid, '9f50acf6-777b-5cba-8a8d-7d55a117440f'::uuid, 10100, 1, 'Maadadee ku rukuman 

Waa macqul courseska qaar ineey concept based yihiin', '2024-07-18T09:30:50Z'::timestamptz),
('f9a87f2b-5c6f-5e62-a324-cf00bc56b94d'::uuid, NULL::uuid, 14996, 5733, 'waa hassan baari', '2023-11-28T10:39:43Z'::timestamptz),
('4b0b8953-9123-5423-b058-8eb2125cdaf1'::uuid, NULL::uuid, 14996, 5888, 'kwrm Ustaad Only Google schoolar isticmaalo', '2024-01-27T04:24:44Z'::timestamptz),
('cd0fb5c1-d272-5d6d-8f7d-a5dedfccea0e'::uuid, 'f9a87f2b-5c6f-5e62-a324-cf00bc56b94d'::uuid, 14996, 5733, 'wali waxbaa jiro', '2024-01-31T14:35:52Z'::timestamptz),
('a19088e1-5c92-542a-9d31-5da714d7c963'::uuid, NULL::uuid, 14996, 10386, 'Thankz ustaad.', '2025-08-16T14:19:41Z'::timestamptz),
('c68cfb85-a897-5746-9074-ae27e6c7b85f'::uuid, NULL::uuid, 14996, 9858, 'Thanks', '2025-10-13T05:19:29Z'::timestamptz),
('56bddc90-3eb6-59a4-afc2-15a29f4d7fc4'::uuid, NULL::uuid, 14996, 11020, 'Asc ustaad markii aan article qorayo introduction Uma bahni miyaa sitoos ah Ayaan u qoraya Literature review sow ma,ahan', '2025-10-14T16:03:30Z'::timestamptz),
('0e39d2cb-25be-5f49-94a3-0da4bcc0c26f'::uuid, NULL::uuid, 15024, 11020, 'AI in aan copy so dhaho oo aan paste  dhaho waa qalad sow ma,ahan ustaad', '2025-10-19T13:33:54Z'::timestamptz),
('d3ea475b-56bc-5b73-ad3e-61550134be0e'::uuid, NULL::uuid, 15176, 5929, 'Good', '2023-12-14T02:43:57Z'::timestamptz),
('66ba50cf-1e2a-556f-8fac-4e488d1ad562'::uuid, NULL::uuid, 15176, 5956, 'thanks ustaad', '2023-12-28T11:54:59Z'::timestamptz),
('d2d6cc7e-ac38-5e15-8782-f3876176159f'::uuid, NULL::uuid, 15176, 6054, 'Manshallah, Fasiix', '2024-01-03T15:16:10Z'::timestamptz),
('f454b7a9-6246-551f-a7e2-b314b01baa4d'::uuid, NULL::uuid, 15176, 6231, 'Wonderful 😊', '2024-03-11T07:13:08Z'::timestamptz),
('60c9aa76-4a91-50ca-ade3-218df417e7f6'::uuid, 'd3ea475b-56bc-5b73-ad3e-61550134be0e'::uuid, 15176, 6358, 'Ustad amxaa u dhaxeya descriptive statitics iyo descriptive aan aqanay oo an soo qaatay oo kamid ahaa research design', '2024-06-02T13:53:49Z'::timestamptz),
('a86c2491-52c7-55ee-8002-3f1e64c0fd31'::uuid, 'd2d6cc7e-ac38-5e15-8782-f3876176159f'::uuid, 15176, 6358, 'Ustd waxn ufahmay statitics waxa la isticmala marki quantitative la joogo', '2024-06-02T14:22:21Z'::timestamptz),
('8899ad6d-d5fd-510a-b552-9e0c407bffd1'::uuid, 'd2d6cc7e-ac38-5e15-8782-f3876176159f'::uuid, 15176, 6358, 'Ustd waxn ufahmay statitics waxa la isticmala marki quantitative la joogo', '2024-06-02T14:22:24Z'::timestamptz),
('8051b436-89cd-5bd3-ab50-f395f4cb385a'::uuid, '60c9aa76-4a91-50ca-ade3-218df417e7f6'::uuid, 15176, 1, 'maya waa isku mid lkn 2 xaalad ayey kala jogaan

markii horna hadaf-ka cilmi barista laga leeyahay ayey laguugu so sharaxay markaana waa markii analyse la sameynayo qeybta descriptve ka galayso', '2024-06-02T19:15:37Z'::timestamptz),
('0d7781a6-8880-5544-b6d5-64354b520c78'::uuid, 'a86c2491-52c7-55ee-8002-3f1e64c0fd31'::uuid, 15176, 1, 'Alright 
qeybta Qulitative-ka wax shaqa kuma lahan Statistics-ka', '2024-06-02T19:16:09Z'::timestamptz),
('3093f843-d0c5-5e3d-8f61-e57d6723aafb'::uuid, NULL::uuid, 15176, 6261, 'sideen casharada u la soodagaa', '2024-11-24T09:17:41Z'::timestamptz),
('970f2c60-5b64-5b2a-a927-0df75969cf99'::uuid, NULL::uuid, 15176, 8801, 'where i can get the lessons as decuments', '2025-01-17T09:06:14Z'::timestamptz),
('6789e082-e64d-5103-85ba-4eebe176481a'::uuid, NULL::uuid, 15176, 6481, 'Mahad sanid ustad', '2025-11-05T06:52:17Z'::timestamptz),
('c6b3243a-b101-5f18-84a3-84844e157d2c'::uuid, NULL::uuid, 15176, 11931, 'Thank you', '2026-06-12T20:08:02Z'::timestamptz),
('baf00bb2-6a2e-5faa-9e73-be6e9dac0910'::uuid, NULL::uuid, 15177, 5486, 'Well presented with clear exemplary methods', '2023-11-27T20:52:35Z'::timestamptz),
('e623f5c1-15de-50b7-a57e-6782bb7c7f5d'::uuid, NULL::uuid, 15177, 6291, 'Very fantastic', '2024-06-09T19:10:56Z'::timestamptz),
('2af591e6-a0c1-5464-a335-a1649d9bf217'::uuid, NULL::uuid, 15178, 6358, 'Ustad variablenwaxn u fahmay astaamaha dadka jawaabaya laga baarayo', '2024-06-02T17:56:13Z'::timestamptz),
('a4730bb1-a8d6-5110-ad05-78606e71c5e5'::uuid, '2af591e6-a0c1-5464-a335-a1649d9bf217'::uuid, 15178, 1, 'Haa lkn not always waxa la baaraayo guud ahaan dad hadii laga baarayo yo hadi any other object laga baaraaayo sida seeds-ka test marki lagu sameynaayo yo wixii la mida', '2024-06-02T19:17:11Z'::timestamptz),
('2bc1e3ef-ef10-530b-a940-a55eb6390c32'::uuid, NULL::uuid, 15179, 6445, 'very relevant and appropriate for me because iam slow learner thank you very engineer Abdi nor', '2024-06-04T09:39:09Z'::timestamptz),
('afb9264d-9051-5b6c-88aa-0e76942be4e0'::uuid, NULL::uuid, 15179, 1936, 'ustaad maxaaa qeybtaan noogu soo hor marin waysay ayadaa fudude', '2024-08-12T08:09:26Z'::timestamptz),
('908300fb-b03f-526f-be9e-bbbe936d50d8'::uuid, 'afb9264d-9051-5b6c-88aa-0e76942be4e0'::uuid, 15179, 1, 'Course-ka 2aad waaye lkn waa hordhaca course-kaan', '2024-08-12T15:59:04Z'::timestamptz),
('1b9b528d-f9bc-5072-b7e0-7d78edb3f970'::uuid, NULL::uuid, 15179, 7108, 'levels of measurments sifiican  ujilci ustaad', '2024-10-04T12:19:31Z'::timestamptz),
('0034a6af-4804-5277-af28-d76453d4db7c'::uuid, 'afb9264d-9051-5b6c-88aa-0e76942be4e0'::uuid, 15179, 6637, 'level of measurement ma cada ustaad', '2025-01-13T12:07:54Z'::timestamptz),
('bdc05abe-bfed-5c73-bdfd-827b465c51fa'::uuid, '1b9b528d-f9bc-5072-b7e0-7d78edb3f970'::uuid, 15179, 8801, 'masha allah ustaadka sharaxaadisa waa fasiix thanks', '2025-02-01T07:25:32Z'::timestamptz),
('30d2c384-7485-5764-9aef-c35c6f5ec896'::uuid, NULL::uuid, 15179, 8730, 'M.a ustad mahadsanid 
As I think there is no confuse everything is clear.', '2025-04-30T16:52:26Z'::timestamptz),
('04b9d1d4-b42a-5bfc-89f0-0789cf12fbee'::uuid, NULL::uuid, 15179, 10214, 'well done clear teacher thank you for your clear explanations', '2025-08-09T08:14:45Z'::timestamptz),
('0853fdfc-3780-57bc-a84f-49e498e16704'::uuid, NULL::uuid, 15180, 5896, 'Ustaad laakiin cochran’s  formula waxaa ku arkay theoretical sample ay isticmaasho oo 385 ah kaas oo ay ku xisaabiso target population ka aad rabto in aad kusoo saarto sample size kaaga 

Tusaale sidan oo kale 

384/(1+384/528)= 222', '2024-03-12T11:13:09Z'::timestamptz),
('ed8ae57e-dcae-560d-9ceb-9f6e7d11cea6'::uuid, '0853fdfc-3780-57bc-a84f-49e498e16704'::uuid, 15180, 5896, '384 ama 385 waa isku mid 

Markaa dariiqadan aad martay baan weli si wacan u fahmin waayo waxaan kusoo arkay ani theoretical sample kaas un baa kusoo saaraa ani', '2024-03-12T11:15:07Z'::timestamptz),
('5eaf876d-cc88-59d9-9faf-5ce3913ad59b'::uuid, NULL::uuid, 15180, 6358, 'Kwrn ustad hadii aan uknown population aan daraasad hore laga sameyn?', '2024-06-03T13:52:53Z'::timestamptz),
('10a434fa-6b51-5b80-bf18-110f4e94237a'::uuid, NULL::uuid, 15180, 6358, 'Sidoo kale erayga z ma waxa uu utaaganyahay confidence interval', '2024-06-03T13:53:39Z'::timestamptz),
('9853a65a-3466-56b0-a790-b999717e9bd7'::uuid, NULL::uuid, 15180, 6358, 'Ustad hal qoraal igu faahfaahi unkown population formula', '2024-06-03T14:12:26Z'::timestamptz),
('1d8aa78e-24ff-5f99-a957-25019c8f6b97'::uuid, NULL::uuid, 15181, 1872, 'ustad ma la isla isticmaali karaa probability sampling iyo non-probability sampling.', '2024-04-26T08:33:07Z'::timestamptz),
('62c94e04-b608-5f05-a95c-8e9b09beb2c7'::uuid, NULL::uuid, 15181, 6358, 'Ustad tusaale hal daraso dhexded maku isticmali karaa dhowr techniques', '2024-06-03T14:07:45Z'::timestamptz),
('2e11408b-5a4e-5686-b344-7d34612b6222'::uuid, NULL::uuid, 15182, 5049, 'Thnkz teacher
1= sida uu macakinku sheegay waxa badana la isticmala class width ka 5--20 
Waxa sida oo kale la isticmala formula=1+3.322×log10N halka N tahay number of observation ka
2= class limits ka marka la sameynayo number ka ugu yar ayaa la soo qaata oo ah 100 kaas ayaad Mar walba number kii class width ka u geynaysa adoo hoos dhigaya maha dhinaciisa 100+5=105 OK 
Marka aad Rabtid inaad dhinac kale bilawdid waa inaad numberka 100 ka hooseeya -1 dhahdaa 105-1=104 sidaas ayaad line ka labaadna u wadeysa ilaa aad 7 class ka gadheysid wbt mahadsanid teacher', '2023-12-31T09:10:50Z'::timestamptz),
('9589cd7a-afa0-5680-963f-bc567014cf75'::uuid, '2e11408b-5a4e-5686-b344-7d34612b6222'::uuid, 15182, 4561, 'thanks for ur Contribution', '2024-02-17T20:01:51Z'::timestamptz),
('e49f5432-a7a2-5e20-a7e0-ee0e41f3fbd5'::uuid, NULL::uuid, 15182, 6358, 'Ustad class boundaries maxuu faaideyaa', '2024-06-04T14:04:21Z'::timestamptz),
('3b26ede0-2622-5844-b265-bb24c1117d8d'::uuid, 'e49f5432-a7a2-5e20-a7e0-ee0e41f3fbd5'::uuid, 15182, 1, 'Marki la sameynaayo Grouped data oo mean ama median ama test kaleba waxaa la adeegsadaa Class boundary 

Sectionka xiga ayaaad ku arki dontaa insha allah', '2024-06-06T16:03:31Z'::timestamptz),
('409c26de-f193-5f5d-925b-e4c21e773705'::uuid, NULL::uuid, 15182, 6168, '35 kuma jirro', '2024-06-12T09:49:49Z'::timestamptz),
('83e520bd-d442-5422-89a6-7cd9091e07e8'::uuid, '409c26de-f193-5f5d-925b-e4c21e773705'::uuid, 15182, 1, 'Exampleska xiga ayaad ku fahmeysaaa

Muhimadu in Classeska lagu dhiso lee ahayd', '2024-06-15T03:01:01Z'::timestamptz),
('c79356e4-2da8-519f-852c-82bc9d1fdbad'::uuid, NULL::uuid, 15183, 5956, 'Thanks', '2024-01-04T11:17:22Z'::timestamptz),
('cb7750f5-362c-5a1d-b30d-a21dfdc5e9cc'::uuid, NULL::uuid, 15183, 9476, 'madama  soo noqnoqosho yeelaneyso xogtu sow groupped noqon meyso.', '2025-05-10T09:55:26Z'::timestamptz),
('50e0b9c0-4766-5f05-ad49-4983f6abfc53'::uuid, NULL::uuid, 15184, 5956, 'mahadsanid teacher', '2024-01-05T10:50:41Z'::timestamptz),
('b594102c-11f7-5a8c-86bc-12e429be7ff1'::uuid, NULL::uuid, 15184, 6358, 'Ustd cumulative frequency wa 2,4,6,8,10 ilaa 20 .
Marka mala dhihi karaa wa tiro dhaban ah ooo hal kabood ah', '2024-06-05T11:01:55Z'::timestamptz),
('0cb875bb-be05-5ece-af47-6f220e2a1ce9'::uuid, 'b594102c-11f7-5a8c-86bc-12e429be7ff1'::uuid, 15184, 1, 'Not always', '2024-06-06T16:02:19Z'::timestamptz),
('dec1d5df-e0c2-5a0f-b2e1-ce2afcef68e7'::uuid, NULL::uuid, 15185, 5956, 'mahadsanid', '2024-01-05T11:34:44Z'::timestamptz),
('3d968c89-6f53-53f0-a3bd-6924b770f912'::uuid, NULL::uuid, 15185, 8989, 'Waa nosocomial infection which means when patients admit to hospital for previous diseases or injuries, while staying in hospital acquired new infection', '2025-03-19T13:44:44Z'::timestamptz),
('5d90399e-c60f-5773-bfec-15d4073a5cb5'::uuid, NULL::uuid, 15185, 9697, 'hospital acquired infection waa caabuqa isbitaalka ay ka qaadaan bukaanada lasoo seexiyo', '2025-05-12T07:43:46Z'::timestamptz),
('9d6592e2-071f-59ad-8f98-69743d35fbab'::uuid, NULL::uuid, 15186, 5956, 'mahadsanid ustaad', '2024-01-05T11:53:25Z'::timestamptz),
('aa8c7997-b708-5281-ac64-d3ed04422815'::uuid, '9d6592e2-071f-59ad-8f98-69743d35fbab'::uuid, 15186, 6343, 'Thank''s', '2024-05-01T11:24:51Z'::timestamptz),
('cf8a7717-9480-5ee6-9827-44f6db976a40'::uuid, NULL::uuid, 15187, 5956, 'thanks', '2024-01-05T12:04:06Z'::timestamptz),
('17176de5-05c6-5ef8-b201-31c1dad28732'::uuid, NULL::uuid, 15187, 6431, 'ustd labo su''alba waan ku wadiinaa adoo mahadsan.
1) lower boundary of the class(marka aan xisaabineyno maxaa 0.5 ugu sii jaree midka lawer ka ahay oo maan dhahno 20-30 midka lawerka ah waa 20 so toos u qaadaneynaa.)
2) mode (ustd hadii frequency oosan soo laablaaban ayadoo grouped data la joogo ma waxaan leenahay totally waa there is no mode mise qaacido gaara oo lagu soo saaro jirto)
 mahadsanid ustd', '2024-09-03T05:50:53Z'::timestamptz),
('3da02925-c4d2-5d7a-bcec-176408243e24'::uuid, '17176de5-05c6-5ef8-b201-31c1dad28732'::uuid, 15187, 6431, 'su''aasha 2aad ustd iska daay qalad ufahmee tan koowaad lee iiga jawaab', '2024-09-03T05:55:44Z'::timestamptz),
('0907552e-43da-51f2-a926-e9b2e132cc1d'::uuid, NULL::uuid, 15187, 11542, 'ustaadow class boundary shimee la isticmalaa?
waxaa arkay xog mode laraadinaayo oo classes leh hadane class boundary mawa la is tic,malaayo', '2026-02-07T11:33:27Z'::timestamptz),
('9ace1f51-2b09-5a43-948d-f7fcb4076cff'::uuid, NULL::uuid, 15187, 11542, '0-20,20-40,40-60,60-80,80-100,100-120,120-140
6         8         10      12       6            5            3', '2026-02-07T11:36:10Z'::timestamptz),
('9ff1f550-bb86-506e-98e6-cdbf9b6cd573'::uuid, NULL::uuid, 15188, 5956, 'Thanks', '2024-01-24T10:59:17Z'::timestamptz),
('7f03984a-0f5f-573f-a0f2-fb74be8e68e9'::uuid, NULL::uuid, 15188, 6066, 'Thank you so much, wonderful presentation', '2024-02-05T20:15:33Z'::timestamptz),
('6206d331-1790-5d6e-a166-0ba16d2efa5e'::uuid, NULL::uuid, 15188, 6358, 'Ustad Range , variance and standard variation markii jawaabta laso saaro macna ahaan ayaa igu adkaaday sida aan u macnaynayo.', '2024-06-06T18:05:40Z'::timestamptz),
('a64ccc36-a486-558d-8ea1-cb2258ed1b43'::uuid, NULL::uuid, 15189, 5956, 'Thanks', '2024-01-24T11:16:24Z'::timestamptz),
('69863848-1c45-5a35-9574-4acf798690a7'::uuid, NULL::uuid, 15189, 6481, 'Wa mahad santhy eng', '2025-11-10T06:36:21Z'::timestamptz),
('4eaf1544-06d3-5a54-b9b3-e13266da8f28'::uuid, NULL::uuid, 15190, 6054, 'ustad cashirka  precentiles ka ku saabsan ma ii furmaayo , markii aan  ku dhufto cashirkii ka horeyay ayuu igu celinaa         
  mahadsnid', '2024-01-15T17:21:40Z'::timestamptz),
('0085e5f0-bb21-5937-8105-a1d6a375fb83'::uuid, NULL::uuid, 15190, 6054, 'ustaad cashirkaan, wuu soo noqdey oo Standard Score ki 22:14 min ka ahaa lee soo noqdey, inaa tirto aa fiicnaan leheed saan loogu wareerin.', '2024-01-22T09:01:04Z'::timestamptz),
('6117e57f-7300-5cd4-bb47-030acd39619c'::uuid, '0085e5f0-bb21-5937-8105-a1d6a375fb83'::uuid, 15190, 6054, 'perentile kana waaba maqanyahay! thanks', '2024-01-22T09:09:10Z'::timestamptz),
('a5da127e-9f60-5589-b88d-1c83cf85bab9'::uuid, NULL::uuid, 15190, 5956, 'Duplicated lesson', '2024-01-24T11:19:15Z'::timestamptz),
('7421e4f9-0a42-590b-91c8-74ea3dac5985'::uuid, NULL::uuid, 15191, 5956, 'Thanks', '2024-01-24T11:22:34Z'::timestamptz),
('64961bec-e96e-5cc6-8263-18f45407f6a4'::uuid, NULL::uuid, 15191, 11236, 'Good', '2025-11-16T08:06:54Z'::timestamptz),
('759ab69f-9782-5fab-b48d-effc41dba0f4'::uuid, NULL::uuid, 15192, 5929, '.', '2023-12-15T11:11:26Z'::timestamptz),
('32c82b02-052a-5021-8d8a-422811b66ff2'::uuid, NULL::uuid, 15192, 6054, 'Data Set 14, 16, 1 7, 18, 19, 20, 24, 31, 32, 54. the interval is -6 to 54. there is no outlier in this data set.', '2024-01-22T09:26:46Z'::timestamptz),
('29a54d07-4fc2-5fae-abe3-c4bbc6fb3431'::uuid, NULL::uuid, 15192, 5956, 'Mahadsanid', '2024-01-24T11:26:20Z'::timestamptz),
('2f14558a-ba97-52c3-a9a4-847be35deaff'::uuid, '759ab69f-9782-5fab-b48d-effc41dba0f4'::uuid, 15192, 6340, 'There is an outlier in data set one but not in set two.', '2024-04-29T14:47:20Z'::timestamptz),
('286bb341-ba5f-5353-b8ef-8fbcae7d1b09'::uuid, NULL::uuid, 15192, 6344, '54 outlet', '2024-05-18T06:16:03Z'::timestamptz),
('5efa48fb-3e39-5132-a276-1758fc4929c9'::uuid, NULL::uuid, 15192, 6344, '14 midpoint', '2024-05-18T06:19:10Z'::timestamptz),
('bd6f9efd-146f-56fd-9983-f16ea6b5e338'::uuid, NULL::uuid, 15192, 6344, 'Q1=17.5
Q3=31.5
Q3_Q1= 31.5_17.5=14
Midpoint =14
1.5×14=21
1.5+31.5=33
Lower 14
Outlet54', '2024-05-18T06:24:59Z'::timestamptz),
('1adcc84c-eaac-57fb-888e-a84d48d62220'::uuid, NULL::uuid, 15192, 6445, '1st line -14 is the lowest number, and 32 is highest, while 54 is an outlier inthe first line numbers.
2nd line-200 is the lowest and  350 is the highest number and there is no any outlier at all.', '2024-06-30T10:06:06Z'::timestamptz),
('91bc60bd-f6fd-593b-90f0-fe68546983e3'::uuid, NULL::uuid, 15192, 6431, '1) the highest value is 48.25 and lowest value is 0.25 so according the dataset there is higher outlier which is 54 and there is no lower outlier in the dataset.', '2024-09-05T06:29:11Z'::timestamptz),
('ba7affa2-83e6-557e-8027-63c407dff8c9'::uuid, NULL::uuid, 15192, 7108, '14,16,17,18,19,20,24,31,32,54, 
Q1=  16+17 =33/2  =16.5
Q3=31+32=63/2 =31.5
IQR=Q3-Q1
31.5-16.5=15x1.5=22.5
16.5-22.5 =-6 extrime low value 
31.5+22.5=54  extrime high value', '2024-10-26T14:31:23Z'::timestamptz),
('d73b0ad1-5f73-5c7b-a0cd-28877a1d3238'::uuid, 'ba7affa2-83e6-557e-8027-63c407dff8c9'::uuid, 15192, 7108, 'Q1=200+331/2=260.5
Q3 343+350/2= 346.5
IQR =Q3-Q1=86

260.5-86=174.5
346.5+86=432.5', '2024-10-26T14:49:11Z'::timestamptz),
('95698aa7-e8e2-5fe9-97be-e4c16ada44ec'::uuid, NULL::uuid, 15192, 2081, 'Question one: Outlier is 54 extreme high value
  (interval is -4.........................52) 
question two: outlier is 200 extreme low value
(interval is 248.5...................475.5)', '2024-11-14T13:51:58Z'::timestamptz),
('dab9126a-a8c6-55d4-a57a-66e9cafda6b1'::uuid, NULL::uuid, 15192, 4763, '14,16,17,18,19,20,24,31 32 and 54
Q1:17 ,
Q3:31 ,
IQR: Q3 - Q2 =31 - 17 =14.
14 × 1.5 = 21
Outliers -4 and 52 , no outliers in this dataset.', '2024-12-09T00:53:37Z'::timestamptz),
('c6980771-c40c-54e1-9009-744a168730a3'::uuid, 'dab9126a-a8c6-55d4-a57a-66e9cafda6b1'::uuid, 15192, 4763, '14,16,17,18,19,20,24,31 32 and 54 Q1:17 , Q3:31 , IQR: Q3 - Q2 =31 - 17 =14. 14 × 1.5 = 21 Outliers -4 and 52 , [54] is outlier in this dataset.', '2024-12-09T01:01:21Z'::timestamptz),
('f624d4e8-2997-5e1e-8781-41a7844a58ab'::uuid, NULL::uuid, 15192, 8426, '14,16,17,18,19,20,21,31,32,54    Q1=16.5   , Q2= 19.5 , Q3=31     ,                                   
IQR = Q3-Q1 =     31-16.5   =  14.5  IQR;                                                                                 multiply IQR to 1.5       1.5(14.5) =  21.75.                                                                    Q1 =  16.5 - 21.75 =  -5.25  and  Q3=  31+21.75 = 52.75,   Hence     54 is the outlier of this data set.', '2025-01-15T10:19:17Z'::timestamptz),
('8bb92ce8-1d83-5140-864e-75a026a4b3d9'::uuid, NULL::uuid, 15192, 8426, '200, 321,327,343,350 .                                                                                                    Q2= 327   ,  Q1= 260.5  , Q3= 346.5 .                                                                                IQR = Q3- Q1 =     346.5- 260.5 = 86                                                                            1.5(86) = 129.                                                                                                                       Q1 = 260.5 - 129 = 131.5.    and Q3 = 346.5+129 = 475.5  ,  HENCE  THIS DATA THERE IS  NO OUTLIER.', '2025-01-15T10:30:58Z'::timestamptz),
('0e06f09a-8873-5fc7-a368-afbb8b9ea696'::uuid, NULL::uuid, 15192, 8763, 'Any value below -4 or above 52 is considered an outlier
The value 54 is greater than the upper bound (52), so it is an outlier.

Final Answer:
𝑂𝑢𝑡𝑙𝑖𝑒𝑟=54', '2025-02-11T08:37:53Z'::timestamptz),
('4def3c41-f0fd-5f3a-88e7-09ec601779b5'::uuid, NULL::uuid, 15192, 8766, 'Order the Data:
   14, 16, 17, 18, 19, 20, 24, 31, 32, 54
Find the Quartiles
 Q1  (14, 16, 17, 18, 19)  Q1 = 17
Q3(20, 24, 31, 32, 54)  Q3 = 31
Calculate the IQR
   IQR = Q3 - Q1 = 31 - 17 = 14
Q1 - 1.5 * IQR = 17 - (1.5 * 14) = -1
 Q3 + 1.5 * IQR = 31 + (1.5 * 14) = 49
Any data point below -1 or above 49 is considered an outlier.
   - In this case, the only outlier is 54, as it is above the upper boundary of 49.
The value 54 is an outlier in this data set.', '2025-02-15T15:23:41Z'::timestamptz),
('be643569-af37-5720-af7f-726c9e95262d'::uuid, NULL::uuid, 15192, 8730, '14, 16, 17, 18, 19, 20, 24, 31, 32 ,54
Q2= 19.5
Q1=16.5
Q3=31
Interquatile Q3-Q1
31-16.5=14.5
14.5x1.5= 21.75
Q3 = 31+21.75= 52.75
Q1= 16.5-21.75= -5.25
Hence 54 is the outlier of the data.', '2025-05-05T04:06:15Z'::timestamptz),
('fed0c93c-7569-5eea-9b95-2efae9efa7f5'::uuid, NULL::uuid, 15192, 9204, 'Arrangment
14,16,17,18,19,20,24,31,32,54
Q1=17 And Q3=31
Q3_Q1  31_17=14
14(1.5)=21
Q1_INQ 17_21= -4
Q3+IQR 31+21=52
Any Number above 52 is High Outlier
Any Number below  _4 is Lower Outlier', '2025-05-08T17:54:09Z'::timestamptz),
('72185a3c-9901-56f7-84cf-093fe4d1e024'::uuid, NULL::uuid, 15192, 9476, 'both of them have outliers', '2025-05-10T12:14:03Z'::timestamptz),
('1087c608-936a-51cd-b6fa-12916d01192a'::uuid, NULL::uuid, 15192, 9476, 'mida kobaad baa leh outlier 54 mida dambe malahan outlier waaxaa soo baxaya qiimo ka sareeya qiimaha mesha ku yaala', '2025-05-10T12:18:39Z'::timestamptz),
('9fa89688-677e-5ee1-8f03-7f6229dbc921'::uuid, NULL::uuid, 15192, 9697, 'TRY 1: outside interval from -5.5 to 39.5, the value 54 outside interval so it''s considered an outlier
TRY 2: Below interval from 287 to 383, the value 350 is above interval so it''s considered non outlier. its high the value an outlier', '2025-05-13T06:33:49Z'::timestamptz),
('d98be74a-1a92-5224-a6c0-6d77884c06a3'::uuid, NULL::uuid, 15192, 9697, 'TRY 1: outside interval from -5.5 to 39.5, the value 54 outside interval so it''s considered an outlier
TRY 2: Below interval from 287 to 383, the value 350 is above interval so it''s considered non outlier. its high the value an outlier', '2025-05-13T06:34:21Z'::timestamptz),
('6d29a164-1ee4-5ce2-ac45-65181d134b70'::uuid, NULL::uuid, 15192, 9697, 'TRY 1: outside interval from -5.5 to 39.5, the value 54 outside interval so it''s considered an outlier
TRY 2: Below interval from 287 to 383, the value 350 is above interval so it''s considered non outlier. its high the value an outlier', '2025-05-13T06:34:35Z'::timestamptz),
('c25c70c7-acfc-51e7-ac68-85a39be9c041'::uuid, NULL::uuid, 15192, 4939, 'let me try
Arrange in order form
14,16,17,18,19,20,24,31,32,54
in orde to get Q1 and Q3 first let me get Q2
Q2=19+20=39/2= 19.5
step one: Find the Q1 and Q3 
Q1= 16+17=33/2= 16.5
Q3= 31+32=63/2= 31.5
step two: Find the interquartile range (IQR)
IQR= Q3-Q1
IQR= 31.5-16.5= 15
step three: Multiply this value by 1.5
1.5(15)= 22.5
step four: subtract value obtained in step3 from Q1 and add the value obtained in step3 to Q3
(16.5-22,5)= -6
(31.5+22.5)= 54
step five: check data set for any data value that fall outside the interval
From -6 to 54. there is no value is outside the interval that is considered an outlier.', '2025-06-30T05:52:13Z'::timestamptz),
('5753b225-86a2-5c39-a48b-fc32c9d1995d'::uuid, '6d29a164-1ee4-5ce2-ac45-65181d134b70'::uuid, 15192, 7197, 'In question 1: 54 is an outlier as it is outside the interval of 14 and 51.
But in question 2 . There is no an outlier', '2025-07-14T10:57:26Z'::timestamptz),
('b54f452c-7399-5fff-95e6-8d2cb2f262e1'::uuid, NULL::uuid, 15192, 7197, 'In question 1.                                                                                                                     54 is an outlier as it is outside the interval of -4 and 51', '2025-07-14T11:00:16Z'::timestamptz),
('15974be5-cc9f-5531-aee2-0a3585b7cfbe'::uuid, 'be643569-af37-5720-af7f-726c9e95262d'::uuid, 15192, 10217, 'Ardayda qaar ayaa AI isticmaalayaan, mana haboona inaa xelikasta isticmaasho. Hadii kamaarmi waysaan (copy and paste) iska ilaali oo wax ka badala jawaabtiisa', '2025-08-11T09:36:45Z'::timestamptz),
('2ee3fff2-1444-526e-97e7-ec143652748e'::uuid, NULL::uuid, 15192, 8081, 'first assigment has an outliers of  54', '2025-10-20T16:40:51Z'::timestamptz),
('fddd8802-1c61-5eae-a9d0-4c9f1c081a4e'::uuid, NULL::uuid, 15192, 11499, 'dataset1 54', '2026-02-08T14:40:46Z'::timestamptz),
('aee6eaa9-00b5-55f8-8cd7-e79e19830161'::uuid, NULL::uuid, 15192, 11539, 'Data set 1. 54 is an outlier. 
data set 2. didnt find any outlier.', '2026-02-08T19:14:34Z'::timestamptz),
('bd0f2869-12e1-565a-82d6-856e9f9e70a6'::uuid, NULL::uuid, 15192, 11529, '1. Assignment-ga Koowaad waxaan helay in 54 ay tahay Outlier halka 2.  Assignment-ga Labaad 321, 327,343 iyo 350 ay yihiin Outliers maadaama ay ka yaryihiin 397.5 haday wax iga qaldanyihiin ila saxa aqayaarey.', '2026-02-13T21:05:35Z'::timestamptz),
('94efeb38-67c4-586c-9986-15109e06a74f'::uuid, NULL::uuid, 15192, 11871, 'Dataset 1.
Outlier = 54
(waayo 54 &gt; 42.5 upper fence)

Dataset 2. 
Outlier = 200
(waayo 200 &lt; 288 lower fence)', '2026-05-11T03:59:54Z'::timestamptz),
('d3b1091b-1fd7-5d86-865f-166b062f96a6'::uuid, NULL::uuid, 15192, 11862, '16,18,19,24,32,54.
Q2=19+24/2
Q2=21.5
Q1=18
Q3=32
IQR=Q3-Q1
IQR=32-18
IQR=14 multiple 1.5 =21
Q1-21
18-21=-3
Q3+21
32+21=53
So that the value 54 is considered an outlier', '2026-05-18T14:34:20Z'::timestamptz),
('7d3dae2d-2928-5902-9218-c3f74918a641'::uuid, 'd3b1091b-1fd7-5d86-865f-166b062f96a6'::uuid, 15192, 11864, 'DATA SET 1 SOLUTION
step1: 14, 16, 17, 18, 19, 20, 24, 31, 32, 54
Q1= 17  Q2= 19.5  and Q3= 31
STEP2: IQR= Q3-Q1= 31-17=14  so IQR=14
STEP 3: IQR(1.5)= 14*1.5= 21, so IQRk= 21
STEP4: lower limit: q1-IQRk= 17-21= -4
           Upper limit: Q3+IQRk= 31+21=52
Conclusion: 54 is an outlier of the data set', '2026-05-28T06:53:18Z'::timestamptz),
('8cec056f-837f-54d1-8aa3-fef8434f1013'::uuid, NULL::uuid, 15192, 12150, 'Using the IQR (Interquartile Range) method:

1️⃣ Data: 24, 32, 54, 31, 16, 18, 19, 14, 17, 20

Sorted: 14, 16, 17, 18, 19, 20, 24, 31, 32, 54

Q1 = 17

Q3 = 32

IQR = 32 − 17 = 15

Lower limit = 17 − 1.5(15) = −5.5

Upper limit = 32 + 1.5(15) = 54.5


✅ No outlier — 54 is still below 54.5.

2️⃣ Data: 321, 343, 350, 327, 200

Sorted: 200, 321, 327, 343, 350

Q1 = 321

Q3 = 343

IQR = 343 − 321 = 22

Lower limit = 321 − 1.5(22) = 288

Upper limit = 343 + 1.5(22) = 376


🚨 Outlier = 200, because it is below 288.', '2026-08-09T18:40:34Z'::timestamptz),
('7e5f4f83-ee86-5d47-a50e-19e356f46b3f'::uuid, NULL::uuid, 15192, 12743, 'Q1: 54 is an outlier 
Q2: there’s no outlier in this data', '2026-11-15T15:58:25Z'::timestamptz),
('6be3ea94-b07a-54f6-ba80-e4771512e37f'::uuid, NULL::uuid, 15193, 4763, '0.62 positive skewed waaye bee siduu negative ku noqonaaa', '2024-12-19T08:46:25Z'::timestamptz),
('94cd35b0-55c9-5906-b380-8a316b598a7a'::uuid, NULL::uuid, 15193, 11761, 'Casharada xagee ka dagsadaa Ustaad', '2026-03-13T16:24:52Z'::timestamptz),
('bce66d83-742e-52d3-aaa3-937719f0b7f5'::uuid, NULL::uuid, 15194, 5956, 'thanks', '2024-01-28T10:48:16Z'::timestamptz),
('1ba42f18-4599-5950-910e-4ea1c573aa82'::uuid, NULL::uuid, 15195, 6054, 'ustaad    cashirka ku saabsan Developing Questionaire , waa ka maqanyahay systemka , markaan ku dhufto cashirkii  ka horeeyay ayuu igu celinaa
 mahadsanid', '2024-01-15T18:18:49Z'::timestamptz),
('933c546e-f5ae-5ae2-bd6e-6fd5f418b44f'::uuid, '1ba42f18-4599-5950-910e-4ea1c573aa82'::uuid, 15195, 3, 'thanks ustaad waan xalineynaa insha alah', '2024-01-16T16:35:34Z'::timestamptz),
('ecab0bdb-322c-5640-9d35-e5ac9d24f8e1'::uuid, NULL::uuid, 15195, 5956, 'Thanks', '2024-02-18T04:30:15Z'::timestamptz),
('d61712ea-b25b-5190-83af-e0a4dda88e53'::uuid, NULL::uuid, 15196, 6307, 'Outlier malaha', '2024-04-27T18:05:47Z'::timestamptz),
('2385ad13-cae1-589f-b5aa-f3380ea01636'::uuid, NULL::uuid, 15196, 6168, 'No outlier', '2024-06-23T12:22:37Z'::timestamptz),
('23a06beb-4a3d-59e9-8261-6d655332c1cd'::uuid, NULL::uuid, 15196, 9525, 'Ustaad Cashirkaan Sidaa sheegtay waaye Wuu adag yahay markii loo fiiriyo excel ka', '2025-05-10T10:59:10Z'::timestamptz),
('2a5c312a-a3d9-5ae8-bdfc-6c50fc5ab151'::uuid, NULL::uuid, 15196, 5766, 'Outlier malahan ustaad', '2025-05-12T15:01:27Z'::timestamptz),
('16da2f53-470d-57c9-a45b-f1891b18f3dc'::uuid, NULL::uuid, 15196, 11865, 'This is one of the most insightful lessons in the course for me. The hands-on data analysis through Excel feels like stepping directly into the world of data analytics.', '2026-05-11T09:02:09Z'::timestamptz),
('81c1a269-a321-5902-83cb-5fd7b1606e53'::uuid, NULL::uuid, 15196, 11865, 'In response to the question raised in the lesson — No, the dataset does not contain an outlier.', '2026-05-11T09:02:51Z'::timestamptz),
('33003fc8-3d60-55b5-8e86-5da8dd7ae479'::uuid, NULL::uuid, 15197, 6445, 'this module was very interesting and practical, thanks for preparing the module in online mode.', '2024-07-15T13:45:56Z'::timestamptz),
('264aa2b8-3093-56c1-aade-bd9058f197b4'::uuid, NULL::uuid, 15197, 12451, 'Thanks Ustaadii, 
Markaa AI-ga u isticmaalo interpretation ka malaga yaabaa plagiarism inoow soo qabto?', '2026-08-26T08:51:53Z'::timestamptz),
('3dfc4c51-8306-54c3-aa50-501c2753da13'::uuid, NULL::uuid, 15331, 4561, 'I Got it', '2023-12-01T13:47:18Z'::timestamptz),
('15f8f9c2-65b8-5c8a-80d7-80d2bb0bb72b'::uuid, NULL::uuid, 15331, 6143, 'I watched', '2024-01-24T15:04:39Z'::timestamptz),
('8dacca45-496f-5f0b-bcd0-ead0ff4e1c4e'::uuid, NULL::uuid, 15331, 6790, '.', '2024-08-21T04:06:24Z'::timestamptz),
('7e30cc0e-2dec-5d3f-89ff-a2b34055b063'::uuid, NULL::uuid, 15331, 7024, 'Watched and Noted', '2024-09-10T12:25:11Z'::timestamptz),
('8e2fc8a9-ff51-5636-9f72-409db87834e2'::uuid, NULL::uuid, 15331, 9492, 'Good explanation', '2025-08-23T06:25:43Z'::timestamptz),
('800a019e-bd2f-588e-b4ea-e3cb655f1d00'::uuid, NULL::uuid, 15332, 6143, 'excellent', '2024-01-22T16:21:02Z'::timestamptz),
('154028e0-3cdb-56d0-9a51-99fbffdef8dd'::uuid, NULL::uuid, 15333, 7024, '.', '2024-11-05T19:17:48Z'::timestamptz),
('26a12446-914e-55b3-b4a1-99e743322e4c'::uuid, NULL::uuid, 15334, 6729, 'Thanks, teacher for understanding.', '2024-11-26T04:41:24Z'::timestamptz),
('e0c67cc2-cf72-5a9b-91bc-4c21bfd1b108'::uuid, NULL::uuid, 15335, 5993, 'cashaarkaan ustaad gab baa ka jira dhanka fahanka tusaalayaasha marka waana ku cusbahay qaabkan e learningka sidee wax isu waaydaartaan macalinka iyo ardadiisa', '2023-12-12T17:35:49Z'::timestamptz),
('4e12fe67-4c25-5846-b3b0-4b09b6fb8a85'::uuid, 'e0c67cc2-cf72-5a9b-91bc-4c21bfd1b108'::uuid, 15335, 4561, 'Qeybta Q&amp;A KA KUSO QOR SUASHADA AMA 615974098 igala so xirir


Ama Commentigaan kuso muji suashada aniga iyo Dhaman ardeyda ku cawineyno', '2023-12-21T16:04:16Z'::timestamptz),
('80dd0226-cdd1-5e99-9fc3-868cd6c1dce3'::uuid, NULL::uuid, 15337, 5993, 'ustaad sginificance maxaa waaye whay baana loo sameeyaa', '2023-12-13T04:57:24Z'::timestamptz),
('4b46a529-2b20-5402-8f21-28656dde7145'::uuid, NULL::uuid, 15337, 5993, 'adiga 9 baa kusoo baday yacni awalna waxay ahyd inaay ka yartahay 0.5 sidaas darteed why baad uleedahy 0.000 waaye significancegu', '2023-12-13T04:59:21Z'::timestamptz),
('f2c22581-97d3-5ace-83c1-5f03e7b7a3d3'::uuid, NULL::uuid, 15337, 6358, 'Ustad P? Maxa utaagantahay', '2024-06-17T14:15:43Z'::timestamptz),
('e9e754b5-027f-5ea9-aac1-1fd6b508a058'::uuid, 'f2c22581-97d3-5ace-83c1-5f03e7b7a3d3'::uuid, 15337, 6358, 'Significance differnce xooga sharxad yar ayay ubaahntahy', '2024-06-17T14:16:47Z'::timestamptz),
('d95bab48-bd67-53cf-901a-36d0220f8ae7'::uuid, NULL::uuid, 15337, 9476, 'ustaad halkaan marka la marayo waxaan is leeeyahay spss in aad sharaxaad gaar ah ka bixiso oo icons kiisa iyo interface ka aad  sharaxdo baaan jeclaa lahaa madaama , software kasta u bahanyahay barasho inta aan la isticmaalin ka hor', '2025-05-08T11:32:37Z'::timestamptz),
('0988ca3d-e6d5-5c4e-afb8-eb3304138496'::uuid, NULL::uuid, 15338, 5993, 'ustaad significancega marka aad jogto mar waxaad istic maalaysaa inuu ka yaryahy 0.5 marna waxaad leedahy waxaad kala jartaa baad leedahy lowerka iyo uperka 2daas nooc ee la istoc maalayo maxaa farqi udhaxeeya', '2023-12-13T05:13:28Z'::timestamptz),
('c232d15c-fda2-583f-9f2c-1f84b681d586'::uuid, NULL::uuid, 15338, 9492, 'good understand ustaad', '2025-10-17T13:45:45Z'::timestamptz),
('d249fdee-cdd9-5ec9-9663-f0f2f4d5c9ad'::uuid, NULL::uuid, 15341, 7024, '.', '2024-11-07T17:54:58Z'::timestamptz),
('0318fbb6-c3f0-5ee1-9ea3-363e157bd65d'::uuid, NULL::uuid, 15343, 10058, 'thanks utaad for you explanation and clarification, may you support me how to  Get or understand on  SD Error, thanks', '2025-08-23T09:42:13Z'::timestamptz),
('74851f94-e6e2-5bac-8d5c-b208577dde0c'::uuid, NULL::uuid, 15347, 10058, 'Thanks ustaad well understood', '2025-08-26T04:01:37Z'::timestamptz),
('12f605e6-7b4f-53fd-8f5c-fe03ec1081f2'::uuid, NULL::uuid, 15348, 6692, 'Sharaxada casharada dadka smart ah kaliyaa fahmaya.', '2024-07-29T12:52:56Z'::timestamptz),
('2964f3be-71d7-5bb5-be85-f22cc3ad7b71'::uuid, '12f605e6-7b4f-53fd-8f5c-fe03ec1081f2'::uuid, 15348, 1, '?????????????????????????????????????????????????', '2024-07-29T18:27:05Z'::timestamptz),
('2df93229-d17b-5bbc-b349-3e71bbff2409'::uuid, NULL::uuid, 15350, 6414, 'Slides-ka cashar-ka iyo SPSS Files-ka hadii aad si, un nagula soo wadaagi karto waan jeclaa lahaa Ustad.', '2024-07-31T07:22:19Z'::timestamptz),
('d467beb3-ed13-5d90-ad6b-f842aecd5aa6'::uuid, '2df93229-d17b-5bbc-b349-3e71bbff2409'::uuid, 15350, 9028, 'Silde yada maheli karaa', '2025-03-07T09:27:25Z'::timestamptz),
('aa3a70bc-4ed8-5f67-8610-23c7a78ad1d4'::uuid, NULL::uuid, 15350, 11761, 'Ustaad data intee kala dagaa', '2026-03-28T04:39:27Z'::timestamptz),
('f21e9504-e940-5675-92be-dc961bd9713f'::uuid, NULL::uuid, 15351, 10058, 'thanks for your explanation and well noted the practical seasion.', '2025-08-26T15:09:28Z'::timestamptz),
('5da1cba1-52ff-5618-89fd-218b4d63f91a'::uuid, NULL::uuid, 15352, 8730, 'Ustad maxa sababay in p value 0.05 loo qaybiyo 6 oo la isticmaalo 0.008', '2025-05-26T03:13:12Z'::timestamptz),
('7857e95a-bc61-5ed3-a7f3-b042f94b57e6'::uuid, NULL::uuid, 15355, 6066, 'Thank you so much for your clear explanation, I have one question. (8) = -66,  where did you find the (8).', '2024-02-20T22:02:18Z'::timestamptz),
('a1576109-f974-5e63-8865-e37d0eca917a'::uuid, NULL::uuid, 15356, 1949, 'Asc
Xogta SPSS ka ee tusaalaha 2aad, weight ka iyo height  ku miyey isweydaarsan yihiin? Ileyn qof 60 cm ama meter ahi ma jiree!', '2024-03-29T19:21:07Z'::timestamptz),
('eb0cde8b-3d97-515e-99fd-4b362ab577b8'::uuid, 'a1576109-f974-5e63-8865-e37d0eca917a'::uuid, 15356, 3, 'waa macqul inaan qaldanay dib ayaaan ugu noqoneynaa isnah aallah

adiga waad mahadsantahay Guleyso', '2024-04-01T06:14:41Z'::timestamptz),
('7027cd0f-0185-5b34-9e43-705c00a3ce33'::uuid, NULL::uuid, 15357, 6358, 'Ustad example 1,2 iyo example three maxa udhaxeeya isku dariiqo looma marine?', '2024-06-23T14:26:42Z'::timestamptz),
('2578cd91-bb84-56e0-bdc0-1463e13b43f2'::uuid, '7027cd0f-0185-5b34-9e43-705c00a3ce33'::uuid, 15357, 1, 'Correlation test-ga marwalba waxaa loo bahanyahay numerical variables sidaa awgeeed Example 1 iyo 2 wey ahaayen numerical lkn example 3 wuxuu ku dhisnaa variables categorical ah weliba Ordinal measure ah sidaa awgeed waa qasab in Compute lagu sameeyo si looga sooo saaro Numerical variables lagu test-gareyn karo Correlation', '2024-06-23T19:38:04Z'::timestamptz),
('b3413659-3a42-5b10-a2d3-4507bd7de759'::uuid, '7027cd0f-0185-5b34-9e43-705c00a3ce33'::uuid, 15357, 6358, 'Mhdsnd ustd', '2024-07-08T20:48:03Z'::timestamptz),
('8e9e3f12-a021-5116-a974-de6100ed88b9'::uuid, NULL::uuid, 15365, 6343, 'thanks', '2024-05-29T07:07:09Z'::timestamptz),
('72f01ded-91c1-57fd-9d3d-4c0d7963589e'::uuid, NULL::uuid, 15365, 6358, 'Thnk you', '2024-06-27T14:03:12Z'::timestamptz),
('5e3c6e63-5779-521b-9c6c-89afe2ba6610'::uuid, NULL::uuid, 15365, 5030, 'thank you', '2024-08-10T16:32:00Z'::timestamptz),
('44b1c42f-4a2e-5719-9bde-3b58d48baaa8'::uuid, NULL::uuid, 15365, 9153, 'Thank you', '2025-07-17T14:51:42Z'::timestamptz),
('5e7bf75c-2b50-52d5-a9aa-95839ef8d88a'::uuid, NULL::uuid, 15365, 10058, 'thanks Ustaad for you  over welcoming  commitment , there any advanced applied Research statistical plan for your Future to start as advanced level or Degree.', '2025-08-27T12:43:32Z'::timestamptz),
('a9f5a06e-771b-5453-a9a1-bc663f38e308'::uuid, '5e7bf75c-2b50-52d5-a9aa-95839ef8d88a'::uuid, 15365, 10058, 'is there any advanced or Degree course for the future .', '2025-08-31T15:06:53Z'::timestamptz),
('87a40ed7-eab1-56ed-8101-93a541b2b4a1'::uuid, NULL::uuid, 15805, 5705, 'I learnt more about the research', '2024-01-17T12:05:45Z'::timestamptz),
('802b4427-f078-5b7f-a2c2-13403a55d96b'::uuid, NULL::uuid, 15805, 6288, 'I understand more about issues', '2024-04-14T12:46:50Z'::timestamptz),
('b78e262e-70a4-5aad-a268-f4ae95137abe'::uuid, NULL::uuid, 15805, 6358, 'Ustd literature review
If research problem is not known and narrow down. Faah faahi', '2024-05-02T15:02:36Z'::timestamptz),
('cb0f3d06-7978-519b-9d69-76640b932a3d'::uuid, 'b78e262e-70a4-5aad-a268-f4ae95137abe'::uuid, 15805, 1, 'Marki Literature daba galaysid ama bareyso kaliya Ha focus gareyn halka Variable ee bareyso ee broad Variableska u kaso farcama iyo Dhamaan Variableska la mid ka ah ama la siman Inaad hubiso.', '2024-05-03T08:57:54Z'::timestamptz),
('b68577b1-ae2d-5b34-97a1-dd6372bbaf27'::uuid, NULL::uuid, 15805, 6358, 'Theoritecal background fahfahi', '2024-05-04T18:13:35Z'::timestamptz),
('1f2a43a5-fe06-5b15-8bf8-e1dda0d8cff6'::uuid, NULL::uuid, 15805, 6358, 'Ustd theoretical framewok miyaa loola jeda mise waa theoretical kle', '2024-05-06T14:56:51Z'::timestamptz),
('1ba05572-9a72-5280-a683-0cd4021e6d33'::uuid, '1f2a43a5-fe06-5b15-8bf8-e1dda0d8cff6'::uuid, 15805, 1, 'yeas waa isku mid', '2024-05-06T17:50:01Z'::timestamptz),
('7c9dd4c6-26b8-5232-a7b8-09ab63b3cbbf'::uuid, '87a40ed7-eab1-56ed-8101-93a541b2b4a1'::uuid, 15805, 6224, 'L', '2024-06-03T12:19:01Z'::timestamptz),
('ee83eaaa-e363-5c55-adea-61767fa8ac22'::uuid, NULL::uuid, 15805, 5705, 'I am understanding what the reseach is. So i thank to my dear teacher walanwal.', '2024-10-18T15:40:14Z'::timestamptz),
('5fc89113-c02a-5084-828b-edb7a794f8a3'::uuid, NULL::uuid, 15805, 8664, 'What does mean literature?', '2025-01-11T17:12:18Z'::timestamptz),
('4e9d0b73-644d-53c6-bd7c-71c7d09408d6'::uuid, NULL::uuid, 15805, 8756, 'GREAT', '2025-01-16T12:25:36Z'::timestamptz),
('036ee790-8864-5b0f-b546-a1bb38ab11b9'::uuid, NULL::uuid, 15805, 10205, 'Thanks', '2025-07-24T07:47:08Z'::timestamptz),
('bcaf675d-00d8-59ab-8ce5-cf753bcfa772'::uuid, NULL::uuid, 15805, 11158, 'M.a. explained well.', '2025-10-14T06:59:53Z'::timestamptz),
('e093961d-f193-5f17-a9f9-516fba625267'::uuid, NULL::uuid, 15805, 11866, 'Well explained Ustaad 

Thanks', '2026-04-16T09:32:31Z'::timestamptz),
('81e5b61c-dfb7-533f-a1fd-53e0548a351c'::uuid, NULL::uuid, 15806, 6358, 'Ustd ma waxaa ula jeeda quantitative waxad aad dadka weydiin karta kaliya inta aad kusoo sheegtay research questions ama specific objective?
Tankle qualitative hadii xitaa aad ku qorto research questions ma keeni karaa wax kle oo ka qayb qaata lkn aanan ku sheegin research questions', '2024-05-03T14:34:11Z'::timestamptz),
('b9ccb421-92de-50f7-a0c0-f276ff00e83f'::uuid, NULL::uuid, 15806, 10205, '👍', '2025-07-29T08:03:57Z'::timestamptz),
('1a635015-52d1-5d76-8f97-85c5683b3e83'::uuid, NULL::uuid, 15807, 6358, 'Ustd concept iyo Variable markii laga tago qeexitankooda. Mxay muhiim ugu yihiiin research?', '2024-05-03T15:55:07Z'::timestamptz),
('09febdc9-875f-51d7-997e-fa2d9f13f21b'::uuid, NULL::uuid, 15807, 10205, 'Well understood', '2025-07-29T08:09:57Z'::timestamptz),
('d3411a66-a91d-56a1-8ae0-a9ecfb1ebbf1'::uuid, NULL::uuid, 15807, 11158, 'Mashallh.
Well done, usth.', '2025-10-15T07:26:20Z'::timestamptz),
('bb28b498-33e2-59b9-8dfc-ce0c62d1321e'::uuid, NULL::uuid, 15822, 6358, 'Research question maxa waxa loola jeeda research questionka chapter one mise waa questionnaire ayaa laga wadaa', '2024-05-05T17:51:01Z'::timestamptz),
('6bf4d4f9-84de-523a-a43a-0af68c5a9b57'::uuid, 'bb28b498-33e2-59b9-8dfc-ce0c62d1321e'::uuid, 15822, 1, 'Research questionska waa Suaalaha cilmi baaristaadu guud ahaan laga donayo iney ka jawaabto waxaana lagu qoraa ch1 waxana meteli karo Hypothesis ama specific objectives-ka


questionnaire-kana iyaga laga diyaariyaa waana suaaaha dadka la weydinayo waana indicatorska cilmi baarista markaaa waxaaba bedelkoda la adeegsan karaaa Interview ama observation kolba xalada aad baareyso ku xirantahay ama objective-kaaaga', '2024-05-06T17:57:00Z'::timestamptz),
('0ffd59dd-9a35-5457-a944-5f705c50dcd8'::uuid, 'bb28b498-33e2-59b9-8dfc-ce0c62d1321e'::uuid, 15822, 6358, 'Mhdsnd', '2024-05-07T13:53:27Z'::timestamptz),
('2ba25aa8-7eb5-544a-9a10-0ac9aed47b96'::uuid, NULL::uuid, 15822, 10205, 'Ok', '2025-07-29T09:54:58Z'::timestamptz),
('a9fd42bb-017c-5f3a-8245-cfadf252e19b'::uuid, NULL::uuid, 15822, 11158, 'Good.', '2025-10-19T08:27:57Z'::timestamptz),
('24fc62a6-b8ab-5215-911f-ebb27f068aed'::uuid, NULL::uuid, 15833, 10205, 'Thanks', '2025-08-03T15:16:38Z'::timestamptz),
('f9f7aa70-9933-5ba6-8b8e-18e4725c34f8'::uuid, NULL::uuid, 15833, 11175, 'Thanks ustaad', '2025-10-26T22:10:14Z'::timestamptz),
('9a55bc20-cccf-5e16-b7fa-6122e31a6c46'::uuid, NULL::uuid, 15834, 7630, 'prepositions ka tusaale ayaa rabaa ustaad', '2025-04-05T18:10:47Z'::timestamptz),
('23c1558c-6d3f-5807-8d88-6e06226ea0dc'::uuid, NULL::uuid, 15834, 10205, 'Well understood', '2025-08-04T15:54:06Z'::timestamptz),
('6aa5d096-a809-5a82-ab32-8b656b81fafc'::uuid, NULL::uuid, 15836, 11175, 'Thanks ustaad', '2025-10-26T22:33:02Z'::timestamptz),
('58b503e6-85bc-5eb7-9116-c59034311131'::uuid, NULL::uuid, 15837, 6358, 'Ustd backgroud sow maaha IV AND DV oo isi saameynaya sida loo yaqaan', '2024-05-09T17:33:36Z'::timestamptz),
('91371d6a-0e51-5915-958a-86bba27e5564'::uuid, '58b503e6-85bc-5eb7-9116-c59034311131'::uuid, 15837, 1, 'Courseska danbe sida R2 ayaaa faahfaahin fican ka heli dontaaa', '2024-05-10T04:00:46Z'::timestamptz),
('cd5b6120-24f7-56db-8884-d15948e1be61'::uuid, NULL::uuid, 15837, 10058, 'asc ustass, why are we using  General and specific Objectives on Different Chapters , can we use only one time, let me know your Clarification or feedback,thansk', '2025-07-18T16:15:12Z'::timestamptz),
('c9108ad0-c1c0-539e-85ff-0811cdbc4cb5'::uuid, NULL::uuid, 16141, 5768, 'ok', '2024-01-17T14:25:48Z'::timestamptz),
('d928bb14-52eb-547a-a441-53ff625b31c1'::uuid, NULL::uuid, 16141, 5768, 'ok very nice', '2024-01-17T14:26:14Z'::timestamptz),
('a0c7e0bb-421c-5f88-bcac-a6d98d8c5d42'::uuid, NULL::uuid, 16141, 5525, 'I saw many times different area call for  proposal marka manuscript aayaa lamid yahay', '2024-01-27T10:43:06Z'::timestamptz),
('ab28ef81-697b-55cc-98e4-a2f4ebbb26e6'::uuid, 'a0c7e0bb-421c-5f88-bcac-a6d98d8c5d42'::uuid, 16141, 5525, 'adiga raali ah ustaaad wd mahadsanthy', '2024-01-27T10:43:55Z'::timestamptz),
('464c3a9f-dda3-53f0-8aeb-1f64f253a708'::uuid, NULL::uuid, 16141, 6436, 'Okay I understand thanks', '2024-06-02T23:49:34Z'::timestamptz),
('3e679eb9-2eeb-538b-bdbc-03626fa176ac'::uuid, NULL::uuid, 16141, 6450, 'well understanding thanks', '2024-06-09T13:58:34Z'::timestamptz),
('07fa5129-f657-5c3b-867a-9e0034a46412'::uuid, NULL::uuid, 16141, 6553, 'A good beginning lesson.', '2024-06-17T17:19:22Z'::timestamptz),
('57bd8726-cfbf-53a5-978a-8afa507ef4b8'::uuid, NULL::uuid, 16141, 6565, 'lama maqlayo sxb codkaa ka xiran', '2024-06-29T21:19:22Z'::timestamptz),
('dc19f0a0-a4c0-58d5-839b-30dfc5d3fd52'::uuid, NULL::uuid, 16141, 9813, 'Irror ayaa jiro ayauu leeyahay', '2025-06-04T06:03:13Z'::timestamptz),
('4a4a64ea-f553-5131-9579-535c0f65efe2'::uuid, NULL::uuid, 16141, 9840, 'Ustaad next vedio ma shaqeynaayo', '2025-10-03T04:17:30Z'::timestamptz),
('ac7e99ff-dccf-542f-8567-aa460f70f4d1'::uuid, NULL::uuid, 16141, 4620, 'M.a brce waa best somali school of research an Elearning', '2026-01-02T14:48:59Z'::timestamptz),
('d2d814a1-366c-56d6-9cab-04d1e8fbe7e9'::uuid, NULL::uuid, 16145, 6553, 'Well elaborated.', '2024-06-17T17:30:40Z'::timestamptz),
('170e3a98-7e2f-5453-a443-3409b93cb621'::uuid, NULL::uuid, 16145, 7108, 'aadbaan ufahanay', '2025-09-01T12:07:02Z'::timestamptz),
('2e22ec63-f782-5284-aa50-47c367364662'::uuid, NULL::uuid, 16148, 6239, 'Journal Indexing maxaa waaye!!', '2024-05-01T09:48:40Z'::timestamptz),
('1f0a10b1-257e-5c36-8068-3b7f3cc9f5f2'::uuid, NULL::uuid, 16150, 6138, 'Listened', '2024-03-12T12:07:10Z'::timestamptz),
('b520bf38-0e1a-550e-8e11-52f616fd4003'::uuid, NULL::uuid, 16152, 6239, 'Ustad ma jiraan journaaalo lagu daabaco 30$ ama 50$.', '2024-05-04T22:10:50Z'::timestamptz),
('efe4bc68-dbe3-5f16-be3f-c4da528103ed'::uuid, 'b520bf38-0e1a-550e-8e11-52f616fd4003'::uuid, 16152, 1, 'Weey jiraan lkn waxay u badantahay iney Indexed ahayn', '2024-05-05T04:07:03Z'::timestamptz),
('55386e9a-ff81-58a5-b4cf-e36a6b8a3acb'::uuid, NULL::uuid, 16152, 6340, 'Noted', '2024-12-30T15:57:05Z'::timestamptz),
('f7e69eb1-4bad-5e32-9f8c-28e803bed5c5'::uuid, NULL::uuid, 16152, 11287, 'Aad baan ufahmay casharka', '2026-03-17T12:03:30Z'::timestamptz),
('1c1d5ac1-7131-5099-bec9-57c427201663'::uuid, NULL::uuid, 16152, 11816, 'Thank you lecturer. I understood very clear', '2026-03-25T15:27:49Z'::timestamptz),
('cdd30801-77f7-51c1-8cfa-5cb0701aadb6'::uuid, NULL::uuid, 16152, 11816, 'clearly', '2026-03-25T15:29:41Z'::timestamptz),
('38809312-3f89-5414-ae05-2cee34bebabc'::uuid, NULL::uuid, 16152, 4834, 'Very clear 100%', '2026-05-14T18:12:19Z'::timestamptz),
('8e51124d-ece1-5abb-a94e-bf49664487b4'::uuid, NULL::uuid, 16165, 7177, 'search strategy iyo research strategy ayaa mooda in aad macalin isku dhex dartay, qixitaanka ah systematics plan for conducting research , malaha research strategy baa lahayd. 

search strategy malaha si guud systematics plan for searching literature.  steps aad qortay ma waxa ay la xiriiraan searching literature.


mahadsanid.', '2025-10-23T15:09:22Z'::timestamptz),
('599f5d6d-6f8b-51f4-ac68-09ca579ecf4c'::uuid, NULL::uuid, 16167, 8989, 'Clear and easy explanation. Thanks my mentor for your simplicity', '2025-05-28T14:59:06Z'::timestamptz),
('53b794c2-33ee-5a02-af14-fe841443f4a7'::uuid, NULL::uuid, 16168, 6450, 'ustd Documentiga intee kahelayaa MAHADSANID', '2024-06-18T11:40:45Z'::timestamptz),
('b3b3c23d-5c6c-577e-8a2e-321574439d04'::uuid, NULL::uuid, 16168, 7061, 'Buuga ma heli karaa ustaad', '2024-10-04T04:00:47Z'::timestamptz),
('fb32102a-5ac9-540d-be54-b96e4a7c9b3b'::uuid, NULL::uuid, 16168, 7051, 'Documentigaana ubaahanhy ma heli kara ustaad', '2024-11-02T14:56:32Z'::timestamptz),
('d8da5dca-39bf-521a-bbae-e889841dc4cb'::uuid, 'fb32102a-5ac9-540d-be54-b96e4a7c9b3b'::uuid, 16168, 1, 'Qeybta Resource ka degso dhamaantoood', '2024-11-02T17:48:10Z'::timestamptz),
('a4f0b757-18a9-5899-b262-d58bc26c54e9'::uuid, NULL::uuid, 16168, 7108, 'waan soogudbiyay', '2025-06-17T08:27:50Z'::timestamptz),
('c69521ae-f28c-5c02-8f61-cb7a65e1b1c0'::uuid, NULL::uuid, 16169, 11020, 'It''s good', '2025-10-07T09:17:57Z'::timestamptz),
('cb1ff680-b87a-5918-8e0e-102a35dc026a'::uuid, NULL::uuid, 16174, 11020, 'Introduction or Letarature mid kood si practices ah Mano Tusi kartaa adiga oo sitoos ah references xigasho  u sameynayo at lest one page.
Hadda waxa natusi haysaa article Diyaarsan', '2025-10-07T16:02:06Z'::timestamptz),
('0bb1ef01-4baf-527c-880c-797d64a95927'::uuid, 'cb1ff680-b87a-5918-8e0e-102a35dc026a'::uuid, 16174, 1, 'Shaqoyinkaas Technicalka ah Courseka ka horeysa ee thesis book-ga lagu so sameyay', '2025-10-08T04:07:40Z'::timestamptz),
('746b9284-faf7-53a5-8406-5a8d4db0cb1b'::uuid, 'cb1ff680-b87a-5918-8e0e-102a35dc026a'::uuid, 16174, 11020, 'Methodology by practices miyaa lagu soo sameyey', '2025-10-08T06:44:02Z'::timestamptz),
('8fef609e-f043-5d07-a37e-df99f8cc2684'::uuid, NULL::uuid, 16175, 11020, 'Technical ka qeybta methodology by practices miyaa lagu soo bartaa', '2025-10-08T06:47:51Z'::timestamptz),
('f1fd2628-d90f-5507-996c-b4a0e7f79d7e'::uuid, NULL::uuid, 16176, 6251, 'Aad ayad udheereysay waana uu adagyahay', '2024-03-31T10:41:30Z'::timestamptz),
('028e23e1-6d7d-57fa-8c8c-4aba65d6f89b'::uuid, 'f1fd2628-d90f-5507-996c-b4a0e7f79d7e'::uuid, 16176, 3, 'ustaad waxaa macqul ah inaad rukumatay How to write article adigoon so qaadan ama safican u practice gareyn course-ka Research Methodology by practice 

sababto wey isku xiranyihiin.

article-kan la qorayana waxaa laga diyaarinoyaa thesis book course-kaa hore lagu so qoray

si aad taloyin dheriya u hesho igala so xirir
615974098 eng walanwal', '2024-04-01T06:13:50Z'::timestamptz),
('3267a99e-e7c3-5dc3-8c7c-dc95f7429422'::uuid, NULL::uuid, 16176, 6553, 'Ustaadi waa heer  sare balse wuxuu ku fiicnaa inaa 2 u kala qaybiso si fahanka u fududaado oo aan laga caajisin. Mar labaad ayaan si deggan ugu noqonayaa casharkaan.', '2024-07-25T19:37:35Z'::timestamptz),
('88694577-a1a4-5cce-b437-788544016691'::uuid, NULL::uuid, 16179, 7108, 'waad noo dadaashay allha kusharfo', '2025-07-02T17:46:42Z'::timestamptz),
('814fe138-1baa-5ee9-8f0a-a4462562f825'::uuid, NULL::uuid, 16184, 5768, 'ok done', '2024-01-26T09:11:47Z'::timestamptz),
('e3d4509d-0cd8-5c4d-8418-90981835cc24'::uuid, '814fe138-1baa-5ee9-8f0a-a4462562f825'::uuid, 16184, 5768, 'it is effective contributes the paper writing skills', '2024-01-26T09:12:31Z'::timestamptz),
('f0ee00bc-7faf-5568-b64f-4899444f08f1'::uuid, NULL::uuid, 16184, 5768, 'it is effective contributes the paper writing skills', '2024-01-26T09:17:00Z'::timestamptz),
('5fe4562e-fdc3-5490-8c58-fc2e8512c60c'::uuid, NULL::uuid, 16184, 5768, 'it is effective contributes the paper writing skills', '2024-01-26T09:17:01Z'::timestamptz),
('3b0af95d-1f8e-5c22-9fd6-99ba20003655'::uuid, NULL::uuid, 16184, 6150, 'well done instructor walanwal.', '2024-02-24T12:34:01Z'::timestamptz),
('0aaebf27-9f72-57df-8c42-473af7a373ab'::uuid, NULL::uuid, 16184, 4973, 'ustaadi videoga submit manuscript ma i shaqeynayo ee maxaa qaldan', '2024-05-21T10:33:07Z'::timestamptz),
('bdf816ab-a57f-5583-b6f9-6d6d7f5db0df'::uuid, '0aaebf27-9f72-57df-8c42-473af7a373ab'::uuid, 16184, 1, 'Muqaalkaas ciladu waa dhankeena



balse hambalyo ku leenahay madaaama dhamaadkii gaadhtey\', '2024-05-21T18:40:36Z'::timestamptz),
('3a8ec7f4-bb72-5f17-9885-b65fde8ec0d8'::uuid, NULL::uuid, 16184, 6258, 'Dear teacher, The video tutorial on how to submit a manuscript is not working for me. Where is the problem?', '2024-06-11T08:31:30Z'::timestamptz),
('0433930e-16e4-5953-9ec6-108e665ae4c2'::uuid, '3a8ec7f4-bb72-5f17-9885-b65fde8ec0d8'::uuid, 16184, 1, 'Dib ayan u hubneynaa sorry', '2024-06-11T18:02:08Z'::timestamptz),
('23b2c4a6-f853-52fe-8419-d2d3d71e9a01'::uuid, NULL::uuid, 16184, 6431, 'Ustad vedioga how to submit Manuscript, ma shaqeeynaayo maxaa xala ?', '2024-07-10T18:05:57Z'::timestamptz),
('0891f2e5-ed1d-54c5-86be-718c5699638f'::uuid, NULL::uuid, 16184, 7056, 'video gan how to  submit the manuscript shaqayn maayo ustaad', '2024-10-11T17:58:12Z'::timestamptz),
('5c0df3cc-b533-5f41-b991-24df10552063'::uuid, NULL::uuid, 16728, 6458, 'Aawy he sawirada mesha ad so dhiga dhahday maclin', '2024-06-08T18:13:41Z'::timestamptz),
('1251b9be-287d-51ea-b364-27d7a0e5ff92'::uuid, NULL::uuid, 16728, 6454, 'Ustad away he portfolio resource ka', '2024-07-03T08:18:52Z'::timestamptz),
('26e5092e-3c95-5173-86d3-b3ffda3621df'::uuid, NULL::uuid, 17810, 3921, 'Good', '2024-05-03T18:36:16Z'::timestamptz),
('255f7c14-63da-557a-b32e-49d12af14ba3'::uuid, NULL::uuid, 17810, 6503, 'Hi', '2024-06-11T08:05:23Z'::timestamptz),
('419896f3-d826-5895-988f-73e7086554ca'::uuid, NULL::uuid, 17810, 6620, 'Asc,', '2024-07-07T10:45:28Z'::timestamptz),
('7cc06ec1-75bc-5aca-b325-4ca7f535f558'::uuid, NULL::uuid, 17810, 7168, 'ASC', '2024-10-05T14:31:49Z'::timestamptz),
('fe16d430-17b2-5c65-ae55-a36ebf5bca28'::uuid, NULL::uuid, 17810, 7221, 'minka ka fogyahey Minka ma fahmin ustaad', '2024-10-16T09:54:07Z'::timestamptz),
('b5823ed7-e1fa-51f6-a2bc-30b91f031f3d'::uuid, NULL::uuid, 17810, 8679, 'Waxad mooda in problem ka jiro marka aad next tirahdid ma garano inay keligay tahay wuxu ku dhaya casharkii hore ku noqo.', '2025-01-02T07:26:42Z'::timestamptz),
('a713741a-6107-59c3-95cf-440e778eccc7'::uuid, NULL::uuid, 17810, 8981, 'salaam ustadi Problem ayaa iga heysta markan Rabo inan ugudbo Second lesson wuxuu ileeyahay Cashirkii hore soo dhameyso anigoo dhameystay wuuna iga xiranyahy casharka labad', '2025-02-08T18:07:17Z'::timestamptz),
('66c3bc12-3789-545b-9f3f-3926a595f66f'::uuid, 'a713741a-6107-59c3-95cf-440e778eccc7'::uuid, 17810, 1, 'Waxaad u baahantahay inaad Marck As Complete ku dhufuto cashirka marka ka gudbeysid si kan xiga ugu gudubto', '2025-02-09T04:13:06Z'::timestamptz),
('69cf6b21-1e53-5e4c-b818-a14393f5f730'::uuid, NULL::uuid, 17810, 9013, 'Caashirka xiga sidee ku hela', '2025-02-12T11:57:31Z'::timestamptz),
('46699376-0b22-5975-879d-e39411594077'::uuid, NULL::uuid, 17810, 9086, 'Ustaadow waxay cilad kajirta qabki looga gudbi lahaa cashirka labaad.', '2025-03-01T02:52:13Z'::timestamptz),
('831a9fb9-8011-50dd-b2fb-aa4339cd9a06'::uuid, '46699376-0b22-5975-879d-e39411594077'::uuid, 17810, 1, 'Nagala so xirir qeybta caawimaada ama naga so wac 610887755', '2025-03-01T11:16:51Z'::timestamptz),
('0f144036-ee92-5f20-8917-4bb4c4088f20'::uuid, NULL::uuid, 17810, 9086, 'Wandhameyey', '2025-03-03T09:41:42Z'::timestamptz),
('5b9ef243-6491-59c1-8133-f04caa4cf677'::uuid, NULL::uuid, 17810, 8728, 'iima shaqenaayo cashirka ku xigo', '2025-08-20T06:29:27Z'::timestamptz),
('2363e6a0-206a-577c-82a4-a6c9a312a518'::uuid, NULL::uuid, 17811, 6414, 'Hab-sharaxaadaani way ku adag tahay qof aan Excel-ka aad u aqoonin ama horey usoo baran fahmi karo.

dad horey Excel uyaqaanay sida aniga oo kale ayaaba Dirqi ku fahmaya ee Ustad casharada xiga ee aad duubi dontid sidaan wax ka badal fadlan.', '2024-06-08T14:18:54Z'::timestamptz),
('e0cb5d91-5035-533b-94df-7ca9e9833341'::uuid, NULL::uuid, 17811, 6155, 'halke laga heli karaa data excel ka', '2024-07-06T14:43:43Z'::timestamptz),
('2cfd95ea-7966-5824-baa4-bb417ff42c47'::uuid, '2363e6a0-206a-577c-82a4-a6c9a312a518'::uuid, 17811, 6297, 'Waxaan soo jeedin lahaa in excel analysis xoogaa la saaro wyo course waxay u badan tahay statistics,  mrka dad waxaa jiro sidayda oo kle ah statistics aan rabin oo rabo data analysis in xooga lasaaro', '2024-09-18T06:15:34Z'::timestamptz),
('adc99316-5e5b-58ab-a3f3-4251f719ad7c'::uuid, '2363e6a0-206a-577c-82a4-a6c9a312a518'::uuid, 17811, 5679, 'waa run coursekan saan moodayey muu noqon', '2025-07-20T13:26:23Z'::timestamptz),
('216cbff5-73b2-5916-90b5-593fb64fbbd8'::uuid, NULL::uuid, 17812, 6414, 'one more question

1. where are the Course materials or course Documents like: Excel workbook you are working with,  PowerPoints and also Book for the course?


No course Materials at all !!!!!!!!11', '2024-06-08T14:23:14Z'::timestamptz),
('ee8d52cb-ee5a-555a-b9e7-d9807254da23'::uuid, '216cbff5-73b2-5916-90b5-593fb64fbbd8'::uuid, 17812, 1, 'Ustaad qeybta resource-ka ayaad ka heli kartaaa

Cawimaad dherada nagala sso xirir 610887755', '2024-06-09T19:57:26Z'::timestamptz),
('80fe00e1-a0cb-593a-b1b3-4c2251a555d0'::uuid, '216cbff5-73b2-5916-90b5-593fb64fbbd8'::uuid, 17812, 6682, 'Asc ustad Course material ka ma arko 
Resources xitaa ma arko', '2024-07-31T04:06:27Z'::timestamptz),
('a5d22185-4855-5acb-8823-19127bccb8d9'::uuid, NULL::uuid, 17812, 9491, 'Asc Ustaad shukran waa qaab sharxaad fiican Vourse material-ka xagee laga heli karaa.', '2025-04-20T17:09:54Z'::timestamptz),
('6f96dcb6-2d7c-52fe-b165-130c0079c6f5'::uuid, NULL::uuid, 17820, 7168, 'ustaad please share to me section 2 practice', '2024-10-08T14:29:41Z'::timestamptz),
('fd6a3c1d-4320-574d-8631-616b375c3bb6'::uuid, NULL::uuid, 17820, 7203, 'Thank you all of my Lectures. I fond of this course about excel data analysis. I will continue my journey on Bootcamp of data analysis. I want to be data analyst.', '2024-10-09T12:03:00Z'::timestamptz),
('5dcbfab4-e2a8-59d4-b1cb-d4a73a8dba62'::uuid, NULL::uuid, 17829, 9791, 'hadaan suaalo qabo yaan weydiyaa group aradayna ma jiree', '2025-07-06T18:33:36Z'::timestamptz),
('f957768a-0488-5056-81b8-b3ff93b3b529'::uuid, NULL::uuid, 17832, 8747, 'ustad calculation xisabta sidu ku imaday nooma adan dhamestirin calaamda fectorialka ah meqo u dhigantaa', '2025-01-25T03:56:59Z'::timestamptz),
('689aeaf5-e381-5532-9e06-58a9906667ba'::uuid, NULL::uuid, 18024, 7197, 'Very useful', '2024-10-09T10:21:23Z'::timestamptz),
('ee1cbf0b-7e5d-5f8e-9186-23ccc63a693a'::uuid, NULL::uuid, 18028, 1872, 'Ustad sidee loo save-gareyaa xogta R-Studio', '2024-04-08T10:32:14Z'::timestamptz),
('a016d22a-fa4d-51b5-840d-2696e3fe8b64'::uuid, NULL::uuid, 18028, 6379, 'Ustaad installing package only internet may ubaahantahay', '2024-06-27T07:26:46Z'::timestamptz),
('45a6b0fe-0a35-5fe1-818d-3145236ef24e'::uuid, NULL::uuid, 18028, 6929, 'usdaad markaan package ka  ggplotify soo install gareyay, kadibna aan rabo inaa load gareeyo  wuxu leyahay error baa jira.', '2024-09-10T07:18:42Z'::timestamptz),
('3962a9c0-4471-5694-b816-73502104a70e'::uuid, NULL::uuid, 18028, 6521, 'data R set ku jirta ma mid aad soo gashataa mise waa mid la socota R ta ?', '2024-11-20T13:26:22Z'::timestamptz),
('57a59a7e-f949-5c16-b9f1-8f8ddaa9257f'::uuid, NULL::uuid, 18029, 6565, 'Good presentation', '2024-10-16T20:58:23Z'::timestamptz),
('60d8f6f0-ec09-5482-a621-e4746fc61d41'::uuid, NULL::uuid, 18031, 1872, 'R-studio file ayaan save-gareeyay, markan dib u soo kiciyayna editor-ka kaliya ayaa isoo laabtay. consule-ka code-kii ku jiray waa iga baxay maxaa xal ah.', '2024-04-08T10:59:40Z'::timestamptz),
('2feddb3c-061c-5a45-8ad8-7507a22f19a7'::uuid, NULL::uuid, 18033, 1872, 'Codes:
1. install.packages("tidyverse")
library(tidyverse)

2. install.packages("palmerpenguins")
library(palmerpenguins)
data("penguins",package = "palmerpenguins")
ggplot(data = penguins, aes(x=flipper_length_mm,y=body_mass_g))+geom_point()', '2024-04-08T12:49:35Z'::timestamptz),
('5bd56279-7d26-5cc5-a3be-8c9360f086eb'::uuid, NULL::uuid, 18035, 1872, 'Code used:

#Example with pipe
data("ToothGrowth")
view(ToothGrowth)
#showing the top six data
head(ToothGrowth)
filtered_g&lt;-filter(ToothGrowth,dose==0.5)
filtered_g
View(filtered_g)
filtered_f&lt;-filter(ToothGrowth,dose==1)
filtered_f
View(filtered_f)
arrange(filtered_g,len)
filtered_f
arrange(filtered_f,len)
# note: filter (dose 0.5), means all 0.5 doses will be extracted from the data
# note: arrange (dose 0.5, length), mean all 0.5 doses will be arranged based on their length
# using pipe
filtered_toothgrowth
view(filtered_toothgrowth)', '2024-04-08T13:25:04Z'::timestamptz),
('02c5137d-0257-5bed-9589-272c437cf67c'::uuid, NULL::uuid, 18035, 6929, 'pipes markaa rabo inaa sameeyo ama aan rabo inaa filter gareeyo iima run garaysmaayo? toothgrowth na way ii run garaysantahy,    maxaa xal ah ?', '2024-09-12T19:47:23Z'::timestamptz),
('d164b377-a3e1-5026-bea5-498a7c70ad13'::uuid, NULL::uuid, 18037, 1872, '# data stracture
# Vector
num&lt;-c(10,15,20,25,30)
num
# this sign (:) shows &quot;to&quot; (5:4) means (5 to 4)
num[1:2]
num[1]
num[3:4]
# this text (is) shows question (is it?)
is.numeric(num)
is.logical(num)
# mixing number and text
b&lt;-c(1,2,&quot;yusuf&quot;)
b
is.numeric(b)
is.character(b)
# converting character (b) into numeric = impossible 
as.numeric(b)
# converting Logic (b) into numeric = possible 
k&lt;-c(T,F,T,T)
k
as.numeric(k)
f&lt;-as.numeric(k)
f
# creating vector starting for 1 to 10
a&lt;-c(1:10)
a
# sequence in steps of 3 (use by=)
e&lt;-c(seq(1,10,by=3))
e
h&lt;-c(seq(11,20,by=3))
h
# vector in character
a&lt;-c(&quot;a&quot;,&quot;b&quot;,&quot;c&quot;,&quot;d&quot;)
a
class(a)
# referring to specific value in a vector
a[3]', '2024-04-10T07:24:19Z'::timestamptz),
('7abe6b5a-3763-5be4-b851-89cd92b0b918'::uuid, NULL::uuid, 18038, 1872, '#section 3 factor code
student.height&lt;-c(100,106,121,111,109,111,103,117,114)
student.height
summary(student.height)
airports&lt;-c(&#039;DEL&#039;,&#039;CAL&#039;,&#039;NYC&#039;,&#039;CAL&#039;,&#039;DEL&#039;,&#039;DEL&#039;)
airports
airport.factor&lt;-factor(airports)
airport.factor
summary(airport.factor)', '2024-04-10T07:44:08Z'::timestamptz),
('f5941796-1a83-52f2-b557-82940597be97'::uuid, NULL::uuid, 18040, 1872, '#code for list
a&lt;-c(1,5,7)
b&lt;-c(&quot;green&quot;,&quot;red&quot;)
c&lt;-&quot;welcome&quot;
my.list&lt;-list(a,b,c)
my.list
my.list.n&lt;-list(pieces=a,clour=b,message=c)
my.list.n
my.list.n[2]
my.list.n$clour
my.list.n[&quot;clour&quot;]', '2024-04-10T08:12:49Z'::timestamptz),
('c773dccb-6bb4-5957-a209-1d049d301c55'::uuid, NULL::uuid, 18041, 1872, '# Matrix in R: 2D data (raw and column)
stu.hours&lt;-c(20,24,46,62,22,37,45,27,65,23)
stu.marks&lt;-c(40,55,69,83,27,44,61,33,71,37)
# Matrix function using just stu.hours
stu.matrix.a&lt;-matrix(stu.hours)
stu.matrix.a
stu.matrix.b&lt;-matrix(stu.marks)
stu.matrix.b
# join two column(stu.hours, stu.marks) as stu.data &quot;as one column&quot;
stu.data&lt;-c(stu.matrix.a,stu.matrix.b)
stu.data
stu.matrix&lt;-matrix(stu.data)
stu.matrix
# add the argument nrows to creat 10 rows
stu.matrix&lt;-matrix(stu.data,nrow=10)
stu.matrix
# Naming rows and columns
# add hours and marks as a header and add raw numbers from 1
colnames(stu.matrix)&lt;-c(&quot;Hours&quot;,&quot;Marks&quot;)
rownames(stu.matrix)&lt;-c(1:10)
stu.matrix
# select element in 4th row and 2nd column 
stu.matrix[4,2]', '2024-04-10T11:24:27Z'::timestamptz),
('ec3741d0-e70a-51b9-82eb-4ab1f6c901f0'::uuid, NULL::uuid, 18047, 1872, '# Descriptive Statistics- Median &amp; Mode
student.height&lt;-c(100,106,121,111,109,111,103,117,114)
student.height
median(student.height)
sorted_median&lt;-sort(student.height)
sorted_median
median(student.height)
# importing excel data using R
#working directory
getwd()
setwd(&quot;C:/Users/Yusuf Mahad/Documents&quot;)
# changing working directory
setwd(&quot;C:/Users/Yusuf Mahad/Desktop/Book Shelfs 24/Data analysis R-program&quot;)
getwd()
# importing data (excel.csv)
Practice_1&lt;-read.csv(&quot;Student-height.csv&quot;)
Practice_1
mean(Practice_1$Age)
mean(Practice_1$Height)
median(Practice_1$Age)
median(Practice_1$Height)
# Mode calculation
table(Practice_1$Age)
table(Practice_1$Height)', '2024-04-11T06:43:32Z'::timestamptz),
('ba95613d-d9f1-5a6e-b288-17782038a724'::uuid, NULL::uuid, 18048, 1872, '# measurement of variation
# range (lowest-highest)
student.height&lt;-c(100,106,121,111,109,111,103,117,114)
student.height
range(student.height)
# quantile (0,25,50,75,100) 0= lowest, 25= Q1, 50= median(Q2), 75=Q3, 100= highest
quantile(student.height)
# inter quartile range (Q3-Q1)
IQR(student.height)
# Identify the outlier in the data using IQR
j&lt;-c(100,106,121,111,109,111,103,117,1000,114)
quantile(j)
IQR(j)
lower_bound&lt;-(106.75)-(1.5)*(9.5)
upper_bound&lt;-(116.25)+(1.5)*(9.5)
outlier&lt;-j[jupper_bound]
outlier
# Standard deviation (trim can''t be used in SD)
sd(student.height)
sd(j)
# minimum (min) and Maximum (max)
student.height
min(student.height)
max(student.height)
Practice_1
min(Practice_1$Age)', '2024-04-11T07:34:00Z'::timestamptz),
('09b79c56-7812-56f4-8043-b866b0c58341'::uuid, NULL::uuid, 18051, 1872, 'plot-ka markad run-gareeyso hadii uu kusoo qoro:
Error in plot.new() : figure margins too large
Solution: inta aadan plot-ka run-gareyn waxaa ka hormarisaa:
windows(width = 10, height = 7)
kadib plot-ka run-gareey toos ayuu kugu soo bandhigaa sawirka (scatter plot)

intaan yar waxa ay iga qaadatay 30 daqiiqo.', '2024-04-11T09:31:18Z'::timestamptz),
('f4ce6dff-8bb7-5d19-8e96-b366bb3ea15b'::uuid, NULL::uuid, 18051, 1872, 'Qeybta danbe ee muuqaalka codka iyo casharka waa kala horeyaan', '2024-04-11T10:33:17Z'::timestamptz),
('ca2fbe79-cddd-51f4-b52a-c1c5d5c9c5e0'::uuid, NULL::uuid, 18051, 1872, '# scatter plot (relationship between 2 numerical variables)
# Use data set build on Rstudio
# nycflights13 data set which indicates on New York flights in 2013
install.packages(nycflights13)
library(nycflights13)
nycflights13::flights
f1&lt;-flights
f1
windows(width = 10, height = 7)
plot(arr_delay, dep_delay)
# Adding header to the plot
plot(arr_delay, dep_delay,main = &quot;Arrival vs Departure Delay&quot;)
# Adding x and y axis label
plot(arr_delay, dep_delay,main = &quot;Arrival vs Departure Delay&quot;,xlab = &quot;Arrival delay&quot;, ylab = &quot;Departure delay&quot;)
# plotting a line on top of plot
plot(arr_delay, dep_delay,main = &quot;Arrival vs Departure Delay&quot;,xlab = &quot;Arrival delay&quot;, ylab = &quot;Departure delay&quot;)
abline(0,1)
abline(0,0)
#filtering data
plot(arr_delay[carrier==&quot;UA&quot;],dep_delay[carrier==&quot;UA&quot;])
abline(0,1)
abline(0,0)
windows(width = 10, height = 7)
plot(arr_delay[carrier==&quot;AA&quot;],dep_delay[carrier==&quot;AA&quot;])
# color
windows(width = 10, height = 7)
plot(arr_delay[carrier==&quot;UA&quot;],dep_delay[carrier==&quot;UA&quot;],col=&quot;Red&quot;)
windows(width = 10, height = 7)
plot(arr_delay[carrier==&quot;AA&quot;],dep_delay[carrier==&quot;AA&quot;], col=&quot;Green&quot;)
# combine the colour
windows(width = 10, height = 7)
plot(arr_delay[carrier==&quot;UA&quot;],dep_delay[carrier==&quot;UA&quot;],col=&quot;Red&quot;)
points(arr_delay[carrier==&quot;AA&quot;],dep_delay[carrier==&quot;AA&quot;], col=&quot;Green&quot;)
# partition/superation of multi frame rows
par(mfrow=c(1,2))
windows(width = 10, height = 7)
plot(arr_delay[carrier==&quot;UA&quot;],dep_delay[carrier==&quot;UA&quot;],main = &quot;UA&quot;)
windows(width = 10, height = 7)
plot(arr_delay[carrier==&quot;AA&quot;],dep_delay[carrier==&quot;AA&quot;],main = &quot;AA&quot;)
# pairs of scatter plot
windows(width = 10, height = 7)
pairs(~arr_delay+dep_delay)
windows(width = 10, height = 7)
pairs(~distance+dep_delay+arr_delay+air_time)', '2024-04-11T11:37:14Z'::timestamptz),
('1b1cc2c6-1142-5c6e-b12d-21068007e59a'::uuid, NULL::uuid, 18052, 1872, 'hist(distance) ma ii shaqaynayo??', '2024-04-11T14:46:45Z'::timestamptz),
('2ed8e1c1-56ac-563e-81c3-df65d816a47e'::uuid, NULL::uuid, 18052, 1872, 'hist(distance) qaabkan ayan ku helay:
data()
data("flights")
View(flights)
Distance&lt;-c(flights$distance)
windows(width = 10, height = 7)
hist(Distance)', '2024-04-11T14:59:45Z'::timestamptz),
('e6ad7375-5331-55d8-928f-269aaa83a967'::uuid, NULL::uuid, 18053, 1872, 'Note: qeybtan waay adagtahay.
hadii aad fahmi wayso code-ka hoose isticmaal.
# histogram plot
data()
data("flights")
View(flights)
Distance&lt;-c(flights$distance)
windows(width = 10, height = 7)
hist(Distance)
# customization of histogram
windows(width = 10, height = 7)
hist(Distance,breaks = 10)
hist(Distance,breaks = 30)
# filter by Airplane
View(airlines)
carrier&lt;-c(airlines$carrier)
hist(Distance[carrier==&quot;UA&quot;])
hist(Distance[carrier==&quot;AA&quot;])', '2024-04-11T15:25:19Z'::timestamptz),
('4e69ade8-7c9f-5c40-bb72-d899592bdb89'::uuid, NULL::uuid, 18054, 1872, '# boxplot for outlier detection
boxplot(Distance)
# filtering
boxplot(Distance[carrier=="UA"])
boxplot(Distance[carrier=="AA"])
# two boxplot side by side with same scale
par(mfrow=c(1,2))
boxplot(Distance[carrier=="UA"],main="UA")
boxplot(Distance[carrier=="AA"], main="AA")
# two boxplot side by side with different scale
par(mfrow=c(1,2))
boxplot(Distance[carrier=="UA"],main="UA", ylim= c(0,5000))
boxplot(Distance[carrier=="AA"], main="AA", ylim= c(0,2500))', '2024-04-11T16:23:32Z'::timestamptz),
('8efc3f1a-0465-53ec-a34b-5f7efd9dfa9a'::uuid, NULL::uuid, 18056, 1872, 'resource waxaa ku jiro "Perfume_Volumes2_Sample.csv", "perfume+volumes.csv", ma haysano.', '2024-04-12T05:33:58Z'::timestamptz),
('818de0f6-7843-58d5-8d08-b3e460d3c85c'::uuid, NULL::uuid, 18056, 1872, '# one sample z test using R
# importing csv data into R
setwd("C:/Users/Yusuf Mahad/Desktop/Book Shelfs 24/Data analysis R-program")
getwd()
Perfume_Volumes2_Sample&lt;-read.csv(&quot;Perfume_Volumes2_Sample.csv&quot;)
View(Perfume_Volumes2_Sample)
# Z test&lt;-(mean of sample-given mean)(SD/sqrt(sample size))
mean(Perfume_Volumes2_Sample$Machine.1)
Zvalue&lt;-(152-150)/(2/sqrt(100))
Zvalue
qnorm(0.05)
# interpretation of Z value
# # since our z value is -1.64 which is less than the critical value
# then we reject null hypothesis, we conclude that the mean value is than or 
# equal 150cc', '2024-04-12T05:53:05Z'::timestamptz),
('2f2e0179-0886-5980-a828-a208a4265f73'::uuid, NULL::uuid, 18057, 1872, '# one sample t-test
# t test to compare one sample to test hypothesis
# give (sample=4, mean=150, cl=95%)
vol&lt;-c(151,153,152,152)
t.test(x=vol,mu=150,conf.level = 0.95)
# visualization
install.packages(&quot;visualize&quot;)
library(visualize)
visualize.t(stat = c(-4.899,4.899),df=3,section = &quot;tails&quot;)', '2024-04-12T06:27:59Z'::timestamptz),
('7bb4f323-a1d9-5ec6-99e6-10b98ff0ed1b'::uuid, NULL::uuid, 18058, 1872, '# two sample z test (compare mean of 2 independent variable) = varriance
install.packages("BSDA")
library("BSDA")
per_2&lt;-read.csv(&quot;Perfume_Volumes2_Sample.csv&quot;)
per_2
# Z test of 2 sample
z.test(x=per_2$Machine.1,y=per_2$Machine.2,sigma.x = sd(per_2$Machine.1),sigma.y = sd(per_2$Machine.2))
# visualization of two sample z test
boxplot(x=per_2)', '2024-04-12T08:15:25Z'::timestamptz),
('4c4d612f-e9d5-5f7b-907f-2921f055835d'::uuid, NULL::uuid, 18059, 1872, '# two sample t test equal variance
mcl&lt;-c(150,152,154,152,151)
mc2&lt;-c(156,155,158,155,154)
mcl
mc2
var.test(x=mcl,y=mc2)', '2024-04-12T08:32:20Z'::timestamptz),
('e6d0d2ad-4506-5bac-91ba-a1d8cf6530bf'::uuid, NULL::uuid, 18060, 1872, '# paired t test
Bp.bfre&lt;-c(120,122,143,100,109)
Bp.aftr&lt;-c(122,120,141,109,109)
t.test(x=Bp.bfre,Bp.aftr,paired=T)
# interpretation
# Our result shows the p-value is 0.532 which is much greater than 0.05, 
#this indicates that we accept null hypothesis the blood pressure 
# before and after remains the same', '2024-04-12T08:49:14Z'::timestamptz),
('70ddadc9-c1f9-54d9-9604-69858ff6b934'::uuid, NULL::uuid, 18061, 1872, '08:22 use: 
Machine&lt;-rep(c(&quot;machinel&quot;,&quot;machine2&quot;,&quot;machine3&quot;),time=c(length(mc1),length(mc2),length(mc3)))', '2024-04-12T10:39:20Z'::timestamptz),
('ee8f7a7e-88bb-5575-a063-f816263cd9f5'::uuid, NULL::uuid, 18061, 1872, '# Anova test using R --&gt; F test
# Anova "analysis of variance"
mc1&lt;-c(150,151,152,152,151,150)
mc2&lt;-c(153,152,148,151,149,152)
mc3&lt;-c(156,154,155,156,157,155)
mc1
mc2
mc3
#data preparation and creating data frame
volume&lt;-c(mc1,mc2,mc3)
volume
Machine&lt;-rep(c(&quot;machinel&quot;,&quot;machine2&quot;,&quot;machine3&quot;),time=c(length(mc1),length(mc2),length(mc3)))
vol.mc&lt;-data.frame(volume,Machine)
vol.mc', '2024-04-12T10:45:07Z'::timestamptz),
('a3c257fb-02ac-5624-a479-5da7290ef94e'::uuid, NULL::uuid, 18062, 1872, '08:08 ch.cal&lt;-c((40-50)^2/50)+((60-50)^2/50)', '2024-04-12T11:05:10Z'::timestamptz),
('8792334f-9933-5aa0-a314-778296db11b1'::uuid, NULL::uuid, 18062, 1872, '# goodness of fit test in R --&gt; Use Chi sq test
flip&lt;-c(40,60)
chisq.test(x=flip,p=c(0.5,0.5))
# calculate chi sqr test
ch.cal&lt;-c((40-50)^2/50)+((60-50)^2/50)
ch.cal
# critical value
qchisq(p=0.05,df=1,lower.tail = F)
# interpertation: reject null hypothesis and accept alternative hypothesis
# because critical value (3.841459) is less than calculated chi (4)', '2024-04-12T11:26:45Z'::timestamptz),
('60e7c51e-181f-55b5-8938-c341176855d1'::uuid, NULL::uuid, 18063, 1872, '11:38 use = install.packages("gmodels")', '2024-04-12T12:50:59Z'::timestamptz),
('616f438a-eb38-57d9-820a-6f9514a8e181'::uuid, NULL::uuid, 18063, 1872, '16:33 use= CrossTable(x=fl$carrier,y=fl$year, prop.chisq = F,prop.r = F,prop.c = F,prop.qchisq=T)', '2024-04-12T13:03:08Z'::timestamptz),
('6b6d1be6-443e-5f25-b310-96f362f89d1b'::uuid, NULL::uuid, 18063, 1872, 'Note:
# contingency table in R (relationship between two discrete variable)
# relationship between gender and smoking
op1&lt;-c(22,88,72)
op2&lt;-c(26,62,22)
op3&lt;-c(23,26,66)
op1
op2
op3
opr&lt;-data.frame(op1,op2,op3,row.names = c(&quot;shift1&quot;,&quot;shift2&quot;,&quot;shift3&quot;))
chisq.test(opr)
opr
# critical value
qchisq(p=0.05,df=4,lower.tail = F)
# interpretation= we accept alternative hypothesis since p- value (1.228e-08) &lt; 0.05
# Example (gender and smoking)
smoker&lt;-c(60,35)
nonsmoker&lt;-c(40,40)
gender&lt;-data.frame(smoker,nonsmoker,row.names = c(&quot;male&quot;,&quot;female&quot;))
gender
chisq.test(gender)
qchisq(p=0.05,df=1,lower.tail = F)
# create table using gmodel package
install.packages(&quot;gmodels&quot;)
library(gmodels)
library(nycflights13)
fl&lt;-nycflights13::flights
fl
head(fl)
CrossTable(x=fl$carrier,y=fl$year)
CrossTable(x=fl$carrier,y=fl$month)
# Removing unnecessary column
CrossTable(x=fl$carrier,y=fl$year, prop.chisq = F,prop.r = F,prop.c = F,prop.qchisq=T)', '2024-04-12T13:05:05Z'::timestamptz),
('0cb885e6-d8c0-57ac-8e8c-2976e8eeb491'::uuid, NULL::uuid, 18063, 1872, 'Mahdsanid, Macalin.', '2024-04-12T13:07:19Z'::timestamptz),
('7525ee82-3509-516b-89b0-24c34785607c'::uuid, NULL::uuid, 18359, 6746, 'Hello ustaad I''m kudhaqsade sidee tahay', '2024-08-11T14:37:24Z'::timestamptz),
('567ed0ba-64d9-5a67-9e8e-46fca127cc8c'::uuid, NULL::uuid, 18369, 6458, 'si fiican ayaan u fahma masha allah', '2024-10-07T02:37:05Z'::timestamptz),
('8c158b30-ed3a-540c-b38f-e2cfa23408c9'::uuid, NULL::uuid, 18542, 7003, 'Laambad mahadsanidiin', '2024-09-10T11:27:37Z'::timestamptz),
('de4e5671-bf49-5da0-923f-b7bd0fb3ccc2'::uuid, NULL::uuid, 18751, 6491, 'Thanks', '2024-06-09T06:32:28Z'::timestamptz),
('0d1be0e9-372e-5f2f-928f-ddf42c76be52'::uuid, NULL::uuid, 18755, 6491, 'Good', '2024-07-19T11:11:56Z'::timestamptz),
('aa4f0d9d-1039-5358-bb58-eae9d7b678e5'::uuid, '0d1be0e9-372e-5f2f-928f-ddf42c76be52'::uuid, 18755, 6491, 'Si fcn waaye', '2024-07-19T11:12:11Z'::timestamptz),
('2d719188-aa80-5e56-b240-fc110c94f937'::uuid, NULL::uuid, 18757, 6491, 'Mahadsanid', '2024-07-19T11:26:23Z'::timestamptz),
('96ca74bc-9fff-5a83-9bc8-9c165552ef6e'::uuid, '2d719188-aa80-5e56-b240-fc110c94f937'::uuid, 18757, 6491, 'Ok', '2024-07-19T11:26:39Z'::timestamptz),
('6cce5fa2-392e-50b7-8924-84f61d37c2e3'::uuid, NULL::uuid, 18758, 6491, 'ok', '2024-07-20T10:40:30Z'::timestamptz),
('59d3308c-9e27-5a99-b499-a9a4ecb0570d'::uuid, NULL::uuid, 18767, 8762, 'Resources-ka aaway ustaad', '2025-04-19T19:24:13Z'::timestamptz),
('70d4b03d-75a9-5264-841e-1837e461b7e5'::uuid, '59d3308c-9e27-5a99-b499-a9a4ecb0570d'::uuid, 18767, 1, 'Qeybta Resource ka ayaad ka degsan kartaa ama nagala so xirir 610887755', '2025-04-20T07:33:46Z'::timestamptz),
('668f0a77-9b71-5e6e-8810-6b7e3ba13934'::uuid, NULL::uuid, 18783, 6491, 'good', '2025-05-27T11:17:43Z'::timestamptz),
('3f69de79-da41-59d1-8125-a2f5f73e9ced'::uuid, NULL::uuid, 18783, 6491, 'aad iyo aad u fcnyahy', '2025-05-27T11:24:12Z'::timestamptz),
('ce7b588c-b73a-5a84-a54d-9a881ed3aa80'::uuid, NULL::uuid, 19117, 6373, 'to learn', '2024-05-05T13:25:15Z'::timestamptz),
('56969e45-f0a5-568d-8cda-9785a6335485'::uuid, 'ce7b588c-b73a-5a84-a54d-9a881ed3aa80'::uuid, 19117, 1, 'Suashada ma cada mohamed', '2024-05-05T17:37:37Z'::timestamptz),
('e0c67575-76f8-5256-9e8f-e73e11024979'::uuid, NULL::uuid, 19117, 9526, 'Mahadsanid ustaad, waxbadan ayaan ka faa''iiday', '2025-06-02T06:39:30Z'::timestamptz),
('c15007f4-1a26-5e2b-8d10-26789e175cb3'::uuid, NULL::uuid, 19118, 6373, 'good  concept', '2024-05-06T09:58:47Z'::timestamptz),
('0e53cbbe-3d16-5d2d-9103-34e94ec24826'::uuid, NULL::uuid, 19119, 8454, 'have completed but it doesnt allows to proceed', '2025-06-21T08:07:12Z'::timestamptz),
('f21a6c61-e054-53b2-9e8d-ce33c4862552'::uuid, NULL::uuid, 19128, 9360, 'Top level', '2026-09-18T11:25:18Z'::timestamptz),
('4f9142fe-28ef-58a1-a545-cdb030ca8ab8'::uuid, NULL::uuid, 19129, 9697, 'Degrees of Freedom (Df) marwalba 1 in laga jaro constant miyaa?', '2025-06-11T05:57:18Z'::timestamptz),
('c01018d2-87f1-5401-b34d-5972a98a76fb'::uuid, NULL::uuid, 19132, 9028, 'Ustaad slide yada
Ama buug ma heli karaa', '2025-03-09T12:30:36Z'::timestamptz),
('70b55b5a-f6ee-5330-8739-9e44ed3cc4ff'::uuid, NULL::uuid, 19142, 6373, 'teacher study hours (x) while  gba (y) mohoo', '2024-05-08T10:47:40Z'::timestamptz),
('adafed90-064a-5430-b2fc-9f5e39ac55f0'::uuid, '70b55b5a-f6ee-5330-8739-9e44ed3cc4ff'::uuid, 19142, 1, 'Haaa study hrska ayaa IV ah Dv-giiguna waa GPA', '2024-05-10T03:57:50Z'::timestamptz),
('ff65ca7f-7d8b-547e-b67f-0d3d02bf8628'::uuid, NULL::uuid, 19144, 4561, 'Chi square', '2025-06-10T04:12:05Z'::timestamptz),
('3a3a0dd5-3643-5fbe-87ef-bcd157ec1818'::uuid, NULL::uuid, 19152, 6514, 'mashaa allh aad baan ugu helay waana ku farax sanhy inaan idin ku soo biiro', '2024-06-14T07:11:10Z'::timestamptz),
('7bf59126-6ac5-53d7-8e6d-a26293c051e8'::uuid, NULL::uuid, 19152, 6435, 'Ustaad marka soo install garesto spss ka oo then ku dhufto file ka oo right click dhoho WinRAR ka aad kusi dhufaneysid imaso baxayo ani properties ku egyahay maxa xal ah', '2024-08-11T18:07:10Z'::timestamptz),
('dd3d1e94-a695-53da-acce-7361ff7bf548'::uuid, '3a3a0dd5-3643-5fbe-87ef-bcd157ec1818'::uuid, 19152, 10193, 'Mansha allah ustaad illahay hakubarakeeyo', '2025-09-18T19:31:59Z'::timestamptz),
('4c218b81-3de6-5bb0-bfbc-b3e4a1730105'::uuid, NULL::uuid, 19152, 11103, 'Thanks ustad', '2025-10-09T14:26:57Z'::timestamptz),
('8d4a74eb-213d-5ef7-a7ec-6ed912f15f35'::uuid, NULL::uuid, 19152, 11106, 'Thank you ustad', '2025-11-12T02:54:10Z'::timestamptz),
('cd2f00fd-6163-5c84-8695-41df62fdabc6'::uuid, NULL::uuid, 19152, 11725, 'Thanks ustad', '2026-03-14T17:41:40Z'::timestamptz),
('a1c755f6-b190-5e29-aef2-d0168bb44930'::uuid, NULL::uuid, 19152, 11717, 'thanks ustaad', '2026-03-22T17:50:25Z'::timestamptz),
('54035a13-4969-5c7c-9262-84f984de55c5'::uuid, NULL::uuid, 19153, 6514, 'thnx ustaad', '2024-06-15T06:35:57Z'::timestamptz),
('b34f1765-9a97-5040-8f61-808c03d9cbd1'::uuid, NULL::uuid, 19153, 8828, 'Thank you Ustad', '2025-01-20T07:08:39Z'::timestamptz),
('e49758ce-2c86-5608-8c9c-095802670a5c'::uuid, NULL::uuid, 19153, 11106, 'Thank you ustad', '2025-11-12T03:35:12Z'::timestamptz),
('c6fdf76b-992a-59b7-b157-4d0b2278f307'::uuid, NULL::uuid, 19153, 11725, 'Thanks ustadi', '2026-03-14T17:59:23Z'::timestamptz),
('4e65c9b4-d036-5c66-a150-899911692047'::uuid, NULL::uuid, 19154, 6514, 'thanx teacher', '2024-07-29T04:19:50Z'::timestamptz),
('645f4704-ee55-578a-a7ae-f832b7ab162d'::uuid, NULL::uuid, 19154, 6514, 'thnx', '2024-08-03T06:24:35Z'::timestamptz),
('1aa19f1f-8787-5078-ad62-48ef5b615766'::uuid, NULL::uuid, 19154, 6515, 'asc ustaad, sedaxda nooc ee measure inaa sharaxdo ahayd dadka dhan ma wada yaqaaniin.
sidoo kale all select lee waaye qaar mult choice iyo single choice iyo short text entry malaha miyaa', '2025-09-22T16:50:10Z'::timestamptz),
('4cc0da15-6b82-502d-9e2f-7067627aed5f'::uuid, NULL::uuid, 19156, 6732, 'Aad baan uga faaiday maasha allah', '2024-09-02T08:48:57Z'::timestamptz),
('767c0908-7cf2-5fe0-ac7e-4141c696b2fd'::uuid, NULL::uuid, 19156, 6515, 'skewness maxu qabtaa ustaad?', '2025-09-22T17:09:19Z'::timestamptz),
('8b8fd497-fccb-5b3f-a6bb-510f2c7cf1df'::uuid, NULL::uuid, 19156, 6515, 'what cronbach''s mean?
what is used for?', '2025-09-22T17:12:10Z'::timestamptz),
('8aa8a4b7-9e7f-56e3-b000-06e75175b60e'::uuid, NULL::uuid, 19178, 9272, 'Thanks a lot 🙏 teacher for you effort.', '2025-04-14T17:10:12Z'::timestamptz),
('61a5d17c-faa6-515b-b031-b48b2507e96b'::uuid, NULL::uuid, 19178, 8848, 'thanks eng walanwal', '2026-02-12T06:54:13Z'::timestamptz),
('fb2b138c-b471-5c30-a11b-034208d2eb35'::uuid, NULL::uuid, 19193, 8873, 'if 0.05 less then have NO significance.
if 0.05 more then is significance. that is right', '2025-01-28T07:35:35Z'::timestamptz),
('96323b2e-2f3f-5e1c-ae25-484f6b99da5b'::uuid, 'fb2b138c-b471-5c30-a11b-034208d2eb35'::uuid, 19193, 8873, 'If it is less than 0.05, it is not significant. There is significance if the value is 0.05 or higher. that is right', '2025-01-28T07:38:04Z'::timestamptz),
('985b2d39-b60e-572a-82db-c16d94f9ce4b'::uuid, NULL::uuid, 19193, 8873, 'If it is less than 0.05, it is not significant. There is significance if the value is 0.05 or higher. that is right', '2025-01-28T07:38:37Z'::timestamptz),
('84befd17-3b8c-5c51-aad3-eb3b41e33c35'::uuid, NULL::uuid, 19194, 6538, 'Xogtaan inteen laga heli karaa yacnii sample data da', '2024-07-05T11:02:08Z'::timestamptz),
('881514a4-f565-5fe8-9333-bd255534a795'::uuid, NULL::uuid, 19194, 4561, 'waaw very good', '2025-02-11T12:05:20Z'::timestamptz),
('616fca5e-8d47-5ebb-be9a-454ba4425e99'::uuid, '84befd17-3b8c-5c51-aad3-eb3b41e33c35'::uuid, 19194, 4561, 'Qeybta Resource-ka ka degsan kartaa', '2025-02-11T12:07:56Z'::timestamptz),
('7e2f1547-eaf0-50ef-80af-b9b2fe25ed8a'::uuid, NULL::uuid, 19213, 6373, '5', '2024-06-03T09:46:47Z'::timestamptz),
('8ba0f243-07ee-53fe-84ed-2f858bba7cdb'::uuid, NULL::uuid, 19213, 6538, '4', '2024-08-04T18:07:10Z'::timestamptz),
('fb87ee91-9283-5624-891c-b62e8883ad5c'::uuid, NULL::uuid, 19213, 6358, '5', '2024-08-09T14:51:46Z'::timestamptz),
('a7bb028f-a451-5665-b368-30a0996f2614'::uuid, NULL::uuid, 19213, 6733, '5/5', '2024-08-22T11:05:47Z'::timestamptz),
('7ae7c3bb-b364-5bec-a82c-d5163e62721f'::uuid, NULL::uuid, 19213, 6668, '5/5', '2024-08-23T17:45:26Z'::timestamptz),
('42e89a7d-efff-5bf6-98d5-91547b6fec4a'::uuid, NULL::uuid, 19213, 6789, '5/5', '2024-08-24T09:21:51Z'::timestamptz),
('96572699-1ac5-5323-84b7-c5bcecab15b6'::uuid, '7ae7c3bb-b364-5bec-a82c-d5163e62721f'::uuid, 19213, 10058, '5/5', '2025-10-11T04:48:10Z'::timestamptz),
('3a1d7518-7dfc-5f21-82f0-02fc75338bdc'::uuid, NULL::uuid, 19213, 10199, '5', '2025-10-12T19:41:31Z'::timestamptz),
('78c919ad-125d-5d6c-b74b-0cab1998b998'::uuid, NULL::uuid, 19222, 6791, 'good', '2024-08-17T09:26:11Z'::timestamptz),
('ce96053e-41e3-5b79-8c80-31ff136c6497'::uuid, '78c919ad-125d-5d6c-b74b-0cab1998b998'::uuid, 19222, 4906, 'Good', '2024-08-25T06:40:11Z'::timestamptz),
('a4053440-c629-501a-af1a-4358217cff97'::uuid, NULL::uuid, 19222, 4906, 'Thanks', '2024-08-25T06:40:19Z'::timestamptz),
('a11fd1cd-3b51-5df7-b996-dea3f263f1b8'::uuid, 'a4053440-c629-501a-af1a-4358217cff97'::uuid, 19222, 8677, 'good first lesson i have stata program already', '2025-01-02T14:52:30Z'::timestamptz),
('e446c0d3-9551-5c8f-a064-1f82c04503dd'::uuid, NULL::uuid, 19223, 6691, 'next lesson ayaan iishaqaynayn in la iga caawiyo banrabaa kan ayaa igu soo laalaabanaya', '2024-08-14T17:01:49Z'::timestamptz),
('37b5d3ee-d697-5c29-b034-ccdf46564f6e'::uuid, 'e446c0d3-9551-5c8f-a064-1f82c04503dd'::uuid, 19223, 1, 'Walal MArk as Complete dheh muqaal walba markaa ka bogato the next lesson ayuu toos kuugu gudbin donaaa, wixi caawimaad dheraada nala so xiriir: 610887755', '2024-08-14T17:59:45Z'::timestamptz),
('a6db2ec3-626c-588c-b442-5b8a7430d025'::uuid, NULL::uuid, 19223, 6699, 'Thanks ustaad waa waxa oogu muhiimsan in interface manipulation ka lafahmo', '2025-12-12T18:43:23Z'::timestamptz),
('a5c38a05-a754-5088-80fb-680bd89d9653'::uuid, NULL::uuid, 19226, 6699, 'Thanks teacher amazing practice', '2025-12-13T04:28:25Z'::timestamptz),
('155bf908-c879-5ad3-910f-f9f68fa8f946'::uuid, NULL::uuid, 19227, 11599, 'sideen setup stata kuhelaa', '2026-04-11T13:54:03Z'::timestamptz),
('ec977e72-7391-5d04-b23a-4e6d272709f3'::uuid, NULL::uuid, 19228, 6545, 'command aan rabo sida loo qoro sideen ku ogaadaa', '2024-07-09T15:06:44Z'::timestamptz),
('a6fe3f78-2cf6-503d-ae53-a05f9decc5e9'::uuid, 'ec977e72-7391-5d04-b23a-4e6d272709f3'::uuid, 19228, 1, 'ustaad markaa Click ahaan u sameyso Command gana wuu kuso muuqaan', '2024-07-09T16:57:47Z'::timestamptz),
('c606861f-ff95-5ac3-831d-474adfd41fef'::uuid, NULL::uuid, 19231, 8680, 'Resource, any data ma hayo', '2025-02-16T18:16:29Z'::timestamptz),
('262697f7-4f1f-56bc-96cf-cdd90b3320ec'::uuid, 'c606861f-ff95-5ac3-831d-474adfd41fef'::uuid, 19231, 8680, 'i find it', '2025-02-16T18:18:58Z'::timestamptz),
('e4fda6a6-7f5d-5740-8031-42e694ccca56'::uuid, NULL::uuid, 19234, 8989, 'Sample Data: Blood Pressure Reduction by Medication Type
Patient ID	Medication Type	Blood Pressure Reduction (mmHg)
Patient 1	                     Amlodipine	                                              15
Patient 2	                     Amlodipine	                                              20
Patient 3	                     Amlodipine	                                              18
Patient 4	                      Nifedipine	                                                      25
Patient 5	                      Nifedipine	                                                      30
Patient 6	                      Nifedipine	                                                      28
Patient 7	                      Atenolol	                                                      10
Patient 8	                      Atenolol                                                           12
Patient 9	                      Atenolol	                                                       14
This is a classical example (Between-Subjects ANOVA)', '2025-04-01T16:30:13Z'::timestamptz),
('867f8138-6fed-5e62-9f08-728842b8a41f'::uuid, NULL::uuid, 19237, 6970, 'Thanks ustaad', '2024-10-19T15:21:33Z'::timestamptz),
('fdb89dc7-73c8-572f-b0d6-6c3d389424bc'::uuid, NULL::uuid, 19238, 6691, 'Excellent', '2024-10-26T13:44:41Z'::timestamptz),
('6146cc67-8c29-5990-a2ec-17821ff4ec7c'::uuid, NULL::uuid, 19787, 6371, 'hello', '2024-05-04T11:28:58Z'::timestamptz),
('4a8cf231-1885-59e6-ae8a-656488b25b42'::uuid, '6146cc67-8c29-5990-a2ec-17821ff4ec7c'::uuid, 19787, 1, 'So dhawaaw walal

plz inagala so xirir 610887755', '2024-05-04T13:25:45Z'::timestamptz),
('18a30288-128d-52c1-ab17-fd910f8a7563'::uuid, NULL::uuid, 19795, 7025, 'Ustaad aaway waafiPayment', '2024-09-15T21:01:44Z'::timestamptz),
('4760a28f-5185-546d-a111-d7d371496e7a'::uuid, NULL::uuid, 19795, 11043, 'macalin waafipayment aaway', '2025-10-04T10:50:28Z'::timestamptz),
('94f83f80-70c4-51ef-a9ce-78620ca28dde'::uuid, NULL::uuid, 19796, 8759, 'Waafi pay plugging Resources kuma jiro Ustaad', '2025-01-11T14:52:12Z'::timestamptz),
('2eaf5adb-9e35-5fc1-8df4-269d61311845'::uuid, NULL::uuid, 20205, 6459, 'waa dhamaystay casharankn', '2024-06-06T10:03:22Z'::timestamptz),
('bf452d88-5f39-59d8-a021-bc300d206eef'::uuid, NULL::uuid, 20205, 6459, 'completed', '2024-06-06T10:06:02Z'::timestamptz),
('6bdd2a80-4cc7-5dd1-b1cc-809744ae8d59'::uuid, 'bf452d88-5f39-59d8-a021-bc300d206eef'::uuid, 20205, 1, 'Mark as complete dheh si aad ugu gudubto muuqaalka xiga', '2024-06-06T16:01:53Z'::timestamptz),
('59dda99a-baff-57a8-a47b-082548441b3a'::uuid, NULL::uuid, 21547, 8732, 'Ok', '2025-01-08T06:48:59Z'::timestamptz),
('3a8bce7f-2c71-5778-a450-91491f36cb05'::uuid, NULL::uuid, 21695, 6701, 'Asc', '2024-07-29T07:46:38Z'::timestamptz),
('1efab0ef-de51-5ee1-b561-28f68b42663e'::uuid, '3a8bce7f-2c71-5778-a450-91491f36cb05'::uuid, 21695, 6703, 'Wcs', '2024-08-01T08:25:57Z'::timestamptz),
('28943bc1-8000-515e-a8fb-85427ff04e35'::uuid, NULL::uuid, 21695, 6824, 'Masha Allaaha ustaad Aad iyo aad ayaa u mahadsantahay wax badan ayaa ka faaidnay Shugran ustaad', '2024-08-20T14:20:15Z'::timestamptz),
('fdb61e67-6e64-592e-a66d-12c298293970'::uuid, NULL::uuid, 21695, 6824, 'Masha Allaaha ustaad Aad iyo aad ayaa u mahadsantahay wax badan ayaa ka faaidnay Shugran ustaad', '2024-08-20T14:20:17Z'::timestamptz),
('b0fdb673-e2f7-5739-9c34-f06a57b0da8a'::uuid, NULL::uuid, 21695, 6825, 'Mansha Allah mahadsanid ustaad walanwal', '2024-08-20T14:44:08Z'::timestamptz),
('ad1d9bd2-193a-5429-a761-e39db9d43cfa'::uuid, NULL::uuid, 21695, 6841, 'masha allaaha ustaad ajar allaaha kaa siiyo', '2024-08-22T10:21:58Z'::timestamptz),
('befd7c8a-f95d-5f54-99bf-6980b619a6ed'::uuid, NULL::uuid, 21695, 6877, 'Gratitude dear Engineer walanwal .', '2024-08-26T04:16:55Z'::timestamptz),
('ecdd7e54-4bd3-557e-b2ac-e3e89419d953'::uuid, NULL::uuid, 21695, 8498, 'Thanks ustad', '2024-12-10T05:59:04Z'::timestamptz),
('a4f0d036-9f2b-5898-a95d-0ad3be0e8577'::uuid, NULL::uuid, 21695, 8677, 'THAKS', '2025-05-07T18:16:37Z'::timestamptz),
('fee9e21f-57a8-55e9-b755-f020b0aa118a'::uuid, NULL::uuid, 21695, 10746, 'Thank teacher you full filled us more important lesson', '2025-09-11T07:48:56Z'::timestamptz),
('2007fd94-b914-5f06-9ec2-dbe2016e09f3'::uuid, NULL::uuid, 21696, 6703, 'Very fantastic 👏 thanks teacher', '2024-08-01T08:28:19Z'::timestamptz),
('c420381b-8c8a-5a28-9be7-e2542f85d114'::uuid, NULL::uuid, 21696, 6824, 'Alx mhsnid ustaad Allaaha kuu barakeeyo cilmigaaga', '2024-08-20T14:31:47Z'::timestamptz),
('94f7acb9-6a38-5a0a-acbe-9ce78afb5819'::uuid, NULL::uuid, 21696, 6836, 'good', '2024-08-21T16:14:03Z'::timestamptz),
('76962874-f010-5b6c-a4d3-b0c4da514163'::uuid, NULL::uuid, 21696, 6838, 'Masha allh. Ustaad aad &amp; aad baad u mahadsthy. Wax badan baan muuqaalkaan ka fahanthy.
Allha ku barakeeyo.', '2024-08-22T05:58:47Z'::timestamptz),
('ed5e43b6-cfa0-5145-958c-a9a28c409d56'::uuid, NULL::uuid, 21696, 10391, 'Good lesson', '2025-08-09T08:21:48Z'::timestamptz),
('9d8e22fd-f595-5e19-ab67-4b71e0993ced'::uuid, NULL::uuid, 21698, 6967, 'fantastic', '2024-09-30T01:17:39Z'::timestamptz),
('0e94273c-8336-5803-83d4-dcf0d7af2c77'::uuid, NULL::uuid, 21701, 6825, 'mahadsanid ustaad', '2024-08-27T15:08:22Z'::timestamptz),
('6a03e80d-4936-5aa4-9322-4ff9fcbec17e'::uuid, NULL::uuid, 21701, 8604, 'Mahad sanid ustaad', '2024-12-24T13:47:07Z'::timestamptz),
('6a87f3fd-d9c2-50e3-b742-5922d9c257a8'::uuid, NULL::uuid, 21710, 6168, 'waa lees ku daraa', '2024-08-11T18:54:39Z'::timestamptz),
('bf0bc0ae-fb77-5612-bc13-e38e89ff5102'::uuid, NULL::uuid, 21710, 8619, 'Asc wll Pdf maleeyahay', '2025-01-02T18:23:33Z'::timestamptz),
('68321076-6d79-5dff-9573-2c88314a9d0d'::uuid, NULL::uuid, 21710, 9727, 'waxaa la weydiinayaa gabdha aan dhigan iyo kuwa dhigta computer and engineering ka , macalimiinta ne waa lagu dari karaa ileen qeeb bey ka yihiin.', '2025-05-23T10:58:13Z'::timestamptz),
('0ebe2527-e577-5057-b056-d4d5656d7f4b'::uuid, NULL::uuid, 21710, 10339, 'Aniso cusmaan odawaa cali', '2025-07-30T09:26:40Z'::timestamptz),
('ed71832a-4c0a-5a89-a26f-c44e9541a8a4'::uuid, NULL::uuid, 21712, 9727, 'Aaad iyo buu waadax u yahay ustaad masha allaah', '2025-05-28T10:09:53Z'::timestamptz),
('092020f2-1a66-5d99-aa2b-bb79fa153c11'::uuid, NULL::uuid, 21714, 6817, 'Ma sheqeynoye bee', '2024-08-22T15:52:56Z'::timestamptz),
('15ab459f-5e1c-516a-a43d-827b67184fd3'::uuid, NULL::uuid, 21714, 5833, 'H', '2025-03-02T07:22:08Z'::timestamptz),
('c28a8247-4070-506d-92fa-86ca8cb51384'::uuid, '092020f2-1a66-5d99-aa2b-bb79fa153c11'::uuid, 21714, 5833, 'J', '2025-03-02T07:22:22Z'::timestamptz),
('ae2f5121-5fb8-5ad6-98c2-b44d93777137'::uuid, NULL::uuid, 21718, 6583, 'Yes I had joined', '2024-07-03T13:15:25Z'::timestamptz),
('d2ce1c3e-55d1-5e0f-9ee5-102b81a863c6'::uuid, 'ae2f5121-5fb8-5ad6-98c2-b44d93777137'::uuid, 21718, 1, 'Welcome', '2024-07-03T18:47:21Z'::timestamptz),
('98398638-691b-56a9-ae38-f5c01949a78b'::uuid, 'ae2f5121-5fb8-5ad6-98c2-b44d93777137'::uuid, 21718, 6751, 'how to get the dataset', '2024-08-07T18:30:51Z'::timestamptz),
('1827aa57-a50b-595e-9cf5-fcb195cecf8d'::uuid, '98398638-691b-56a9-ae38-f5c01949a78b'::uuid, 21718, 1, 'waxaad ka heli kartaa qeybta resourse-ka', '2024-08-08T11:14:20Z'::timestamptz),
('47fe5d2f-cadd-5de7-b873-a4ea07959ee9'::uuid, NULL::uuid, 21718, 8870, 'Yeah', '2025-01-25T02:26:46Z'::timestamptz),
('2cdde1ef-054c-5388-9522-0476a4dbc1ab'::uuid, NULL::uuid, 21718, 8870, 'Sir Marka kowaad qaab nooce ah Ayaa usoo galin data exel iyada Oo ku diyaarsan Ayaad soo galisay', '2025-01-25T02:39:36Z'::timestamptz),
('896a480e-e708-5716-8660-e9d0c77f8dfa'::uuid, NULL::uuid, 21720, 6591, 'Shipping Cost see ku heshayna please ma sort gareysayna mxaa yeelay midka aan haysano iyo midka aad meeshaan ku isticmaalaysid isku mid ahan marka see wax yeeshayna', '2024-07-22T18:30:28Z'::timestamptz),
('06bc80b3-ff14-5543-a643-af8dbafafdc9'::uuid, '896a480e-e708-5716-8660-e9d0c77f8dfa'::uuid, 21720, 1, 'mahadsanid wixi sual dheraada ustaadka la xariir: 8666334
ustaaad abdishakuur', '2024-07-23T06:32:14Z'::timestamptz),
('35eb5fd6-c497-5e8c-987f-91436b14cf4a'::uuid, NULL::uuid, 21734, 7324, 'Mahadsanid Ustaad Walanwal, Casharka wax badan ayaa ka fahmay', '2024-11-02T09:04:03Z'::timestamptz),
('fdb938f4-44fd-5f2c-84eb-8833c66bfb11'::uuid, NULL::uuid, 21734, 6543, 'Mahadsanid ustaad wan fahmay cashirka', '2025-09-14T19:07:07Z'::timestamptz),
('cf46c5e5-5b91-5ec8-98e7-5bcb8f432966'::uuid, NULL::uuid, 21773, 7324, 'Okay ustaad waan fahmey farqiga Manuscript iyo Article u dhaxeeyo', '2024-11-02T08:47:54Z'::timestamptz),
('dc04ff08-4004-5038-94a0-0b1eafb04ed1'::uuid, NULL::uuid, 21784, 8976, 'great', '2025-02-08T06:40:08Z'::timestamptz),
('0340f540-27cf-562d-9202-c133b59ca830'::uuid, NULL::uuid, 21785, 7169, 'Good service', '2024-10-05T11:51:14Z'::timestamptz),
('811ab67c-cf31-5a19-a2ec-ba74aa00681f'::uuid, NULL::uuid, 21785, 5645, 'asc ustaad sidee ula soo degi karaa temletes free ah', '2025-02-25T22:15:43Z'::timestamptz),
('322b0f60-8bcf-519c-a72f-8e6044770509'::uuid, NULL::uuid, 22062, 6842, 'Waxaan doonayaa course kaan ee seen iskaga diwaan gakiyaa', '2024-08-22T10:48:33Z'::timestamptz),
('4dbfc47a-f16c-5582-9cf4-9d150caa79b2'::uuid, '322b0f60-8bcf-519c-a72f-8e6044770509'::uuid, 22062, 1, 'nagala so xirir qeybta Whatsapp-ka ama 610887755', '2024-08-24T12:12:03Z'::timestamptz),
('97295580-eabc-549f-9f63-ef329ec0b733'::uuid, NULL::uuid, 22062, 7712, 'Wll sidee ku helaa certificate ka coursadaan', '2024-11-17T05:42:45Z'::timestamptz),
('75515bf6-18b4-5b76-bc02-490f7c0e4e99'::uuid, '97295580-eabc-549f-9f63-ef329ec0b733'::uuid, 22062, 1, 'Certificate malahan waa short course', '2024-11-18T08:58:47Z'::timestamptz),
('85a5385e-4609-5113-af23-31fcbef8ed35'::uuid, NULL::uuid, 22062, 9145, 'Ustaad ppt ma helaaa', '2025-03-04T18:08:38Z'::timestamptz),
('abb026f1-1f94-553f-bbf7-479052f372dd'::uuid, '97295580-eabc-549f-9f63-ef329ec0b733'::uuid, 22062, 9013, 'Xisada aan iibsaday ma hayo meshaan.ani dhor.xiisad ayaa ka iibsaday', '2025-08-04T19:28:59Z'::timestamptz),
('060a059a-d309-5d57-a899-46d361b071f6'::uuid, NULL::uuid, 22064, 4995, 'Msha Allah wonderful training, thank u lecturer', '2024-08-01T08:33:01Z'::timestamptz),
('71c3f625-c579-5f01-bcf0-76fad7a01185'::uuid, NULL::uuid, 22477, 6723, 'Complete', '2024-08-02T17:01:33Z'::timestamptz),
('0c049c01-349a-5101-aebe-d7575220b16f'::uuid, '71c3f625-c579-5f01-bcf0-76fad7a01185'::uuid, 22477, 1, 'got it', '2024-08-02T18:52:09Z'::timestamptz),
('46e9d651-714d-5e8d-9d27-d7b41d125c2f'::uuid, NULL::uuid, 22477, 11205, 'Completed this introduction', '2025-10-15T08:33:37Z'::timestamptz),
('4ea1558e-33a8-557b-93bd-e7699a438761'::uuid, NULL::uuid, 22501, 9156, 'Well done Ustaad.', '2025-05-22T11:49:37Z'::timestamptz),
('29d33571-b7ea-5550-b396-666b97ac6ddf'::uuid, NULL::uuid, 22501, 9804, 'masha allah sidaad usharxeeso ms project wuba iifurfurmay o iifududaade', '2025-08-05T05:38:37Z'::timestamptz),
('dedc60b2-49b2-5e94-8450-023983cdcba3'::uuid, NULL::uuid, 22510, 9156, 'Well done Ustaad.', '2025-05-24T12:26:11Z'::timestamptz),
('78388f6f-8ad9-523d-a652-937613e8d8e9'::uuid, 'dedc60b2-49b2-5e94-8450-023983cdcba3'::uuid, 22510, 9156, 'The methods you teach us are helpful and well-organized clear, concise, and complete.
Professionalism can''t be hidden.

Thanks for your amazing Teaching styles', '2025-05-24T12:32:44Z'::timestamptz),
('e428ca21-6a16-51a4-9f84-ee934e1f43b8'::uuid, NULL::uuid, 22510, 9810, 'Waad mahadsantahay, nooc fikrad ah ayaan ka haystaa sida loo abuuro project, laakiin wuxuu ubaahan yahay ku celcelis badan', '2025-08-02T13:13:50Z'::timestamptz),
('83f7fdf6-3a64-58aa-a7cd-c8f89728a7ac'::uuid, NULL::uuid, 22839, 10267, 'ustad left ctrl, right ctrl iyo si lamida 2bada alt maxay ku kala duwan yihiin shaqo ahaan.', '2025-07-25T06:47:34Z'::timestamptz),
('48179b1f-4516-5c81-adcf-35fd857c935f'::uuid, NULL::uuid, 22840, 8964, 'thanks', '2025-04-03T09:08:19Z'::timestamptz),
('22876546-6313-53dc-aeea-7d81a3c0f308'::uuid, NULL::uuid, 22841, 8964, 'thanks', '2025-04-03T09:16:49Z'::timestamptz),
('9b7c7583-f3e8-5e43-bc80-a5413c09915e'::uuid, NULL::uuid, 22842, 8964, 'thanks', '2025-04-03T10:07:22Z'::timestamptz),
('57e155af-30e1-5aa3-b4d8-119ef2ef8d6d'::uuid, NULL::uuid, 22843, 8964, 'thanks', '2025-04-03T10:51:38Z'::timestamptz),
('b44b9e6e-582a-51ae-a54e-de0fe9d2465b'::uuid, NULL::uuid, 22847, 10267, 'm.a thanks  ustaad Yasin', '2025-08-03T12:51:00Z'::timestamptz),
('b33e2dfd-f38c-53b7-aa52-39a59ddcfbce'::uuid, NULL::uuid, 23028, 7157, 'power point,world,exel ustaad exel miyaa ugu horeeyo markii la baranaayo', '2024-10-04T06:58:14Z'::timestamptz),
('29d46b10-acaf-5db3-af44-0b024241a130'::uuid, 'b33e2dfd-f38c-53b7-aa52-39a59ddcfbce'::uuid, 23028, 1, 'Window 11, Ms word, excel, PpT sidaa ukala horayaaan', '2024-10-04T13:17:44Z'::timestamptz),
('7cee098c-6011-56c1-acfb-9c2a27fad198'::uuid, NULL::uuid, 23029, 10707, 'Good teaching', '2025-09-09T13:35:57Z'::timestamptz),
('f59d4313-ed63-59df-a991-14c34647bb13'::uuid, NULL::uuid, 23029, 10702, 'Good teacher', '2025-09-11T03:07:10Z'::timestamptz),
('cc6f0016-c2eb-5ab7-81ea-5bb732187dde'::uuid, NULL::uuid, 23029, 10006, 'thanks teacher', '2025-09-12T12:00:47Z'::timestamptz),
('8d40c44e-9321-5d80-9e82-a4561bee0478'::uuid, NULL::uuid, 23029, 10702, 'Thanks teacher', '2025-10-16T14:09:27Z'::timestamptz),
('b381df67-5081-5dff-bb9e-90b4bc08d942'::uuid, NULL::uuid, 23031, 8481, 'Ustaad qeybta danbe marki sum aan dhaho total ka ma iso baxayo maxa dhcay', '2024-12-14T17:54:39Z'::timestamptz),
('58c8abd2-1240-57fd-9d06-4c958bf8e018'::uuid, NULL::uuid, 23032, 10707, 'Mahadsanid Ustaad', '2025-09-13T13:48:06Z'::timestamptz),
('eb280ba6-420d-5f87-8850-1bd4641e23da'::uuid, NULL::uuid, 23035, 10707, 'MAHADSANID USTAAD', '2025-09-28T14:25:14Z'::timestamptz),
('7db726dc-8971-5b8f-8944-d65a1ab67917'::uuid, NULL::uuid, 23035, 9351, 'Ustad selling price marksto ma iska qiyaasakaraa mse waxaa jiro xeer aa kuso saaran kartid qiimahaa gadaayo sheygaas', '2025-10-12T15:02:16Z'::timestamptz),
('806cdac5-a205-59bc-95e2-1dfeb47782ff'::uuid, NULL::uuid, 23036, 10707, '.', '2025-09-28T14:42:59Z'::timestamptz),
('62c36518-36be-5c57-93e5-8a47a02dd205'::uuid, NULL::uuid, 23037, 8481, 'Wad ku mahadsantihin sida wanagasn ee aad ugu howlantihin ardeyda somaliyad', '2024-12-30T17:57:22Z'::timestamptz),
('9303fa20-5159-5434-88b3-64d0893507e3'::uuid, '62c36518-36be-5c57-93e5-8a47a02dd205'::uuid, 23037, 8481, 'Wad ku mahadsantihin sida wanagasn ee aad ugu howlantihin ardeyda somaliyad', '2025-01-28T08:35:18Z'::timestamptz),
('c9beee86-f586-500a-9dfb-72d729e4792d'::uuid, NULL::uuid, 23037, 8481, 'Wad ku mahadsantihin sida wanagasn ee aad ugu howlantihin ardeyda somaliyad', '2025-01-28T08:35:48Z'::timestamptz),
('327ea1eb-b625-5ffb-9d89-06bd3f8931da'::uuid, NULL::uuid, 23037, 8943, 'Masha allah ustaad aad ayaa ugu mahadsantahay sidaad noogu faideysay', '2025-02-07T16:43:48Z'::timestamptz),
('cdb6fb75-2f7b-5924-8ac2-68c80c07a2d9'::uuid, NULL::uuid, 23037, 8943, 'Data analysis, central tendency video ma arko ha la igu caawiyo ustaad', '2025-02-07T16:51:23Z'::timestamptz),
('ac86b8c2-8963-586e-acd7-4c9834b5f147'::uuid, NULL::uuid, 23037, 6742, 'central tendency VIDIO MALAHAN.', '2025-07-19T18:22:21Z'::timestamptz),
('7953c0f4-1c6d-5890-b4d6-4cf5ae447250'::uuid, NULL::uuid, 23037, 6742, 'CEcentral tendency VIDIO MALAHAN.', '2025-07-19T18:23:29Z'::timestamptz),
('713fa4e3-f4e7-5849-b15b-89cf9870afa0'::uuid, NULL::uuid, 23037, 6742, 'DATE ANALYSIS  CASHARKA KOOWAAD OO FAHAMKA DAATADA GUN-DHIG U AH WUU MAQAN YAHAY, USTAAD YAASIIN IYO ACADAMIYADANA WEEEY MAHADSANYIHIIN 100%', '2025-07-19T20:10:02Z'::timestamptz),
('53c3441b-1792-56f7-b2de-5af480c75c94'::uuid, NULL::uuid, 23037, 6742, 'DATE ANALYSIS  CASHARKA KOOWAAD OO FAHAMKA DAATADA GUN-DHIG U AH WUU MAQAN YAHAY, USTAAD YAASIIN IYO ACADAMIYADANA WEEEY MAHADSANYIHIIN 100%', '2025-07-19T20:10:24Z'::timestamptz),
('66385897-c466-5e8f-8370-a69102f1acb5'::uuid, NULL::uuid, 23045, 9266, 'aad baa u mahadsan tahy eng sida xaqar la,anta aad nooga soo gudbisay koorsada aadka muhiimka u ahayd.', '2025-10-22T15:55:29Z'::timestamptz),
('f8e17c11-e852-50f5-a9b3-05241965d60d'::uuid, NULL::uuid, 23341, 9804, 'Late dawanoya kan bis dhowr jeer dawaday wana fahmay', '2025-09-24T06:41:28Z'::timestamptz),
('0c68b43d-373a-51de-95e6-8a6a7aacd49b'::uuid, NULL::uuid, 23345, 6969, 'yes I''m going with you', '2025-03-26T10:41:13Z'::timestamptz),
('04c215e3-cff4-5e8c-aa7d-41634a64c660'::uuid, NULL::uuid, 23345, 9808, 'Yes I am with u', '2025-07-13T08:00:18Z'::timestamptz),
('7fcf071d-68e6-54d8-b51b-9d52df630b32'::uuid, NULL::uuid, 23349, 9156, 'Si fiican ayay cashiradu u socdaan.
Dhan walba anigu waxaan u arkaa inuu ka fadhiyo cashirku.', '2025-05-27T06:25:56Z'::timestamptz),
('2db3e6e4-b0a2-5bc3-ae2b-2fe611ebeea5'::uuid, NULL::uuid, 23349, 9808, 'ustaad khayr allaha ku siiyo aad ayaan anigu kolay kuula socdaa wax badanna waan ka korodhsaday oo ku saabsan project MNT waanan kula sii socn doonnaa dhamaantayo haddii allaaha awoodda lihi  ogolaado waxanan kaaga mahad celinayaa sida hagar la''aanta ee  ad progaramkan noogu soo gudbisay Allaha ku xafido Inj walanwal', '2025-07-13T11:46:18Z'::timestamptz),
('5ff9c265-8f54-522a-b3a0-a7f45ff65664'::uuid, NULL::uuid, 23349, 9808, 'ustaadoow allaha ku  barakeeyo sifiican ayaan kuula socdaa una fahmay', '2025-08-20T08:12:51Z'::timestamptz),
('cc56c4be-1b7a-56f9-a6a3-e815b4fd2ec1'::uuid, '7fcf071d-68e6-54d8-b51b-9d52df630b32'::uuid, 23349, 10385, 'Good lesson', '2025-08-20T10:18:25Z'::timestamptz),
('2e8cfaa5-01ed-5d10-87b7-d52b0847498f'::uuid, NULL::uuid, 23355, 9156, 'Mansha Allah Ustaad.
Cashiradu waxay u socdaan si cad, kooban, oo dhammaystiran.

Mahadsanid Ustaad.', '2025-05-27T11:09:33Z'::timestamptz),
('df2c2853-3d68-55e1-b6bd-c02baa79c8d6'::uuid, NULL::uuid, 23362, 9156, 'Well done', '2025-05-28T08:58:36Z'::timestamptz),
('9e91d90a-8b4b-5b29-b519-dcf80d66ef89'::uuid, NULL::uuid, 23363, 9156, 'Lacagta kkk', '2025-05-28T09:28:51Z'::timestamptz),
('994b4ca0-f341-5157-921f-ca0ff4d4f441'::uuid, NULL::uuid, 24142, 7084, 'Resources malahelikaraa', '2024-09-21T11:10:12Z'::timestamptz),
('35f47a29-55ad-5ba7-a12a-004d9636576f'::uuid, '994b4ca0-f341-5157-921f-ca0ff4d4f441'::uuid, 24142, 4561, 'qeybta Resource ayaad ka degsan kartaaa', '2024-09-23T07:52:05Z'::timestamptz),
('3b6cd203-0c43-5fb8-a16e-439b60717c62'::uuid, NULL::uuid, 24142, 7092, 'Please  teacher the frist session I wanted as practices  if possible 1step and 6stpes Please  answer thank you lecture', '2024-09-23T14:17:59Z'::timestamptz),
('32421a63-6a76-5be4-b550-3ae406d0f3fd'::uuid, NULL::uuid, 24142, 7096, 'Casharka Ku xiga ima ogolaanayee maxaa sameeyaa', '2024-10-06T05:18:28Z'::timestamptz),
('b919e65f-2e00-571d-8a23-96195fffed71'::uuid, '32421a63-6a76-5be4-b550-3ae406d0f3fd'::uuid, 24142, 1, 'Mark as Complete ku dhufo plz', '2024-10-06T08:59:45Z'::timestamptz),
('2e36c38c-e91c-53c0-8330-3da4e5f357a2'::uuid, NULL::uuid, 24143, 8669, 'Overall, the video quality, voice, and user experience are impressive. However, it would be beneficial if the facilitator could incorporate more engaging elements beyond just reading and translating from the textbook. Addressing the assessments more actively could enhance the learning experience. The session currently leans towards the theoretical side, so adding practical examples or activities would be valuable. Additionally, providing exercises to assess my understanding of the theory would greatly enhance the learning process.', '2025-01-21T19:19:33Z'::timestamptz),
('b5896e2e-6b25-5e3c-aeb1-ef9c90359244'::uuid, NULL::uuid, 24144, 10234, 'Casharka xalqadi aan marayey wan dhameeyey xalqadi ku xigteyna ima furmayso maxa khaldan', '2025-07-17T12:17:47Z'::timestamptz),
('8b0f8154-a2a0-5282-9f54-96decbe67970'::uuid, NULL::uuid, 24146, 6298, 'I completed the lesson so what is required, i wanna go next.', '2025-04-19T18:04:01Z'::timestamptz),
('4e8f06ae-11f4-5840-933a-0149329159c5'::uuid, NULL::uuid, 24149, 6298, 'Done', '2025-04-26T16:07:16Z'::timestamptz),
('b75c6e1f-7322-5872-8284-b85d81f1b51c'::uuid, NULL::uuid, 24151, 6564, 'Ustaad mhd snd sida aad noogu faa''ideysay cilmigaga.

Wxn ku waydiinaa micnaha (Theises Statement) wayo wan ku wareeray plz jwb', '2025-02-11T14:30:17Z'::timestamptz),
('c16eaea2-6cc0-5b60-a08a-aa956976d709'::uuid, 'b75c6e1f-7322-5872-8284-b85d81f1b51c'::uuid, 24151, 1, 'Thesis statement waxaa lagu muujiyaa paragraph-ka 1aad ee Essay-ga waxaana lagu so bandhigaaa pointska aad doneyso inaad kuso bandhigto Essay-gaada kuwaas oo aad mid walba ku faahfaahin doonto Pragraphs-ka xiga e essay-ga', '2025-02-11T17:27:52Z'::timestamptz),
('e2b3c736-12d7-5958-835d-29c4cd843466'::uuid, NULL::uuid, 24151, 6298, 'Done', '2025-04-26T16:29:20Z'::timestamptz),
('00f5da3d-68a2-51b3-83f1-46568d8d2b6c'::uuid, NULL::uuid, 24151, 6298, 'Done', '2025-04-27T16:24:35Z'::timestamptz),
('cf1874bf-57d9-5395-a4a7-8192e7cb2361'::uuid, NULL::uuid, 24152, 6298, 'Done', '2025-05-03T15:59:01Z'::timestamptz),
('8ab1d278-886c-5238-9057-fedd61c9999c'::uuid, NULL::uuid, 24153, 6298, 'Done', '2025-05-03T16:11:48Z'::timestamptz),
('e92587cc-7222-50f8-b70d-c4021477ef76'::uuid, NULL::uuid, 24154, 7099, 'Thanks ustaad wax badan ka faaidey course kaan aad baad umahadsantahy', '2024-10-19T12:36:18Z'::timestamptz),
('011ba977-2874-5163-ab2b-69df914ccb14'::uuid, 'e92587cc-7222-50f8-b70d-c4021477ef76'::uuid, 24154, 6298, 'Done', '2025-05-11T16:01:00Z'::timestamptz),
('dda34e46-a969-535a-bb56-d9eab0cb96f9'::uuid, NULL::uuid, 24682, 5906, 'My name is Abdi', '2024-12-11T22:43:02Z'::timestamptz),
('39cb43bf-db12-5e41-838f-303b7ad3152b'::uuid, NULL::uuid, 24682, 8562, 'My name is Abdi aa saxan ustaad', '2024-12-18T10:41:33Z'::timestamptz),
('b472694b-0ca1-52b1-bba3-df370b9fe0bb'::uuid, 'dda34e46-a969-535a-bb56-d9eab0cb96f9'::uuid, 24682, 8630, 'My Name''s Abdu Qadir', '2024-12-30T13:05:38Z'::timestamptz),
('78995ab5-b68e-54f0-b5f0-194dbe4b4810'::uuid, NULL::uuid, 24682, 7110, 'My name is Abdi✅️', '2025-01-05T18:15:25Z'::timestamptz),
('6dbd65c9-9358-55cd-93e9-b42a6bb71133'::uuid, NULL::uuid, 24682, 8840, 'My name is Abdi', '2025-01-20T18:02:23Z'::timestamptz),
('9baf23a4-c134-5e1d-8595-c1599589ccb8'::uuid, NULL::uuid, 24682, 9158, 'My name is Abdi', '2025-03-06T14:42:43Z'::timestamptz),
('46cc8568-bf63-57e1-a339-2f4956d74647'::uuid, NULL::uuid, 24682, 9235, 'My name is Abdikani', '2025-04-04T10:56:45Z'::timestamptz),
('46ab9772-b8bf-5dfe-9199-2f2aa4b108a7'::uuid, NULL::uuid, 24683, 8562, 'My name is Jack
My name''s Jack
I am Charlotte
I''m Charlotte
My name is Una
My name''s Una
My name is Simone
My name''s Simone
I am Carlos
I''m Carlos
I am Juan
I''m Juan
My name is Miriom
My name''s Miriom
I am Sarah
I''am Sarah', '2024-12-18T11:10:36Z'::timestamptz),
('a3aaeb12-5d07-5118-afed-f7635b09d965'::uuid, NULL::uuid, 24684, 5906, '1- Hello my name is Abdul
2- Hi i am paolo', '2024-12-11T23:18:16Z'::timestamptz),
('94b80493-a01f-5be4-a3d7-c13540816ab5'::uuid, NULL::uuid, 24684, 8562, 'Hi! My name is linda
Hi! My name is Abdull
Hi! My name is paolo 
Hellow My name is linda
Hellow My name is Abdull
Hellow My name is paolo
Hi! Iam linda 
Hi! I am Abdull
Hi! I am paolo', '2024-12-18T13:59:37Z'::timestamptz),
('5017aba1-4a58-5904-b77e-d2be878d9e19'::uuid, NULL::uuid, 24684, 8562, 'Hi! My name is linda Hi! My name is Abdull Hi! My name is paolo Hellow My name is linda Hellow My name is Abdull Hellow My name is paolo Hi! Iam linda Hi! I am Abdull Hi! I am paolo
Hellow I am linda 
Hellow I am Abdull
Hellow I am poalo', '2024-12-18T14:05:55Z'::timestamptz),
('c9e280d3-53bb-5b65-a52b-00167b2068b1'::uuid, NULL::uuid, 24684, 8630, '1: Hi ! Guy''s My Name is Abdul

2: Hello ! i Am Paolo', '2024-12-30T13:34:54Z'::timestamptz),
('43da00d9-0f58-5b12-ad1b-1d277094e4d5'::uuid, NULL::uuid, 24685, 5906, 'isse---i-s-s-e', '2024-12-11T23:25:56Z'::timestamptz),
('6b240f59-acec-5ddb-8225-f5f85e903d19'::uuid, NULL::uuid, 24685, 8562, 'My name'' Ismail, I-S-M-A-I-L', '2024-12-18T14:18:18Z'::timestamptz),
('a3aeebe6-e011-584f-83b9-be2d99faab91'::uuid, NULL::uuid, 24685, 8562, 'Ismail Abdullahi, I-S-M-A-I-L A-B-D-U-L-L-A-H-I M-O-H-A-M-E-D', '2024-12-18T14:20:33Z'::timestamptz),
('6a43e7bb-019c-57f0-b125-79fd27ce9329'::uuid, NULL::uuid, 24685, 8630, 'Name Abdul Qadir
 First Name Spell is A-B-D-U-L Q- 
             -A-D-I-R
Last Name Spell''s D-A-U-D', '2024-12-30T13:50:12Z'::timestamptz),
('49fe8cbc-d221-5c73-ae86-58c6014c1b2b'::uuid, '43da00d9-0f58-5b12-ad1b-1d277094e4d5'::uuid, 24685, 7142, 'My name is Kamal k_a_m_a_l', '2025-10-10T11:13:33Z'::timestamptz),
('70759ad0-ec7e-5cb6-9dc2-2f064cd4c397'::uuid, NULL::uuid, 24686, 7315, 'I want conversation', '2024-11-14T17:04:37Z'::timestamptz),
('cb9bda0f-6639-5fc1-b787-91ff1bc2d89a'::uuid, NULL::uuid, 24686, 8562, '1- B-E-L-I-N-D-A
2- L-E-W-I-S
3- E-D-A-M-S
4- B-O-B
5- S-P-E-N-C-E-R
6- K-A-T-E W-A-L-L-A-C-E
7- S-A-U-L  J -A-C-K-S-O-N
8- N-A-T-A-L-I-E  L-A-U', '2024-12-19T01:44:20Z'::timestamptz),
('53c0617f-b61d-5608-a7ca-165aaaecfbce'::uuid, NULL::uuid, 24687, 8562, '1-My name is Bashir
B-A-S-H-I-R
2- I''m Ben james
B-E-N J-A-M-E-S
3- my name is Molly
M-O-L-L-Y
4-My name lopez
L-O-P-E-Z
5- I''m Nadiya latif
N-A-D-I-Y-A L-A-T-I-F', '2024-12-19T02:08:23Z'::timestamptz),
('01cfd109-b03c-5b5c-b4c2-c9894dc08ecf'::uuid, NULL::uuid, 24688, 8540, 'This lesson is good', '2024-12-18T17:25:46Z'::timestamptz),
('f53346ad-a11a-56d5-ba70-1fe819164a9e'::uuid, NULL::uuid, 24688, 8562, 'Thanks teacher', '2024-12-19T12:28:20Z'::timestamptz),
('39462458-26bf-5093-bbbf-4e5979e857e4'::uuid, NULL::uuid, 24688, 11074, 'Macalin somaliya carab miyaa', '2025-10-25T13:00:41Z'::timestamptz),
('e577db3a-2cf6-526c-9505-40852fab35be'::uuid, NULL::uuid, 24689, 8562, 'My grand father is 60 year old', '2024-12-21T03:41:43Z'::timestamptz),
('8580567a-7496-5407-a718-fce803d1ef6e'::uuid, NULL::uuid, 24689, 8562, 'My grand father is 60 years old', '2024-12-21T03:43:14Z'::timestamptz),
('39c981f5-2fef-5d6b-8b88-94e574ea4e78'::uuid, 'e577db3a-2cf6-526c-9505-40852fab35be'::uuid, 24689, 8540, 'My grandfather 55 years old', '2024-12-21T16:55:35Z'::timestamptz),
('715f2e80-f89d-5334-ab50-d5b5e84949e2'::uuid, NULL::uuid, 24690, 8562, 'Thanks teacher', '2024-12-21T03:52:42Z'::timestamptz),
('6c0cba5e-72d0-5232-bdef-11f67466bc7c'::uuid, NULL::uuid, 24690, 8562, 'I am 25 years old
You are 25 years old
He is 25 years old
She is 25 years old
It is 25 years old
We are 25 years old
They are 25 years old', '2024-12-21T13:07:07Z'::timestamptz),
('bb6821bb-5d1e-5c2d-8e86-5263c16529a7'::uuid, NULL::uuid, 24691, 8562, 'One 
Two 
three
Four 
five
Six
Seven
Eight
Nine
Ten
Eleven 
Twelve 
Thirteen 
Fourteen 
Fifteen
Sixteen
Seventeen
Eighteen
Nineteen
Twenty
Twenty-one
Twenty-two
Thirty 
Fourty
Fifty
Sixty
Seventy
Eighty
Ninety
One hundred', '2024-12-21T13:24:23Z'::timestamptz),
('bb5c2b75-ef9b-530f-bc74-21e14d7569a7'::uuid, NULL::uuid, 24692, 8562, '11 eleven
17 seventeen
34 thirty-four
59 fifty-nine
85 eighty-five', '2024-12-21T13:42:13Z'::timestamptz),
('831327be-0593-5c9b-9204-dd65c0047c85'::uuid, NULL::uuid, 24692, 8562, 'Theo is 45  years old

Madison is 27 years old

Jeremy and tenya are 90 years old

We are 29 years old

I am 34 years old', '2024-12-21T13:45:20Z'::timestamptz),
('767ffb05-fcba-5270-8384-06cc43afb8f1'::uuid, NULL::uuid, 24693, 8562, '13- thirteen, 30 thirty 14-fourteen, 40-forty, 15-fifteen, 50-fifty, 16-sixteen, 60-sixty, 17-seventeen, 70-seventy, 18- eighteen, 80-eighty 19-nineteen,90 ninety', '2024-12-22T13:47:39Z'::timestamptz),
('e4622b0b-9d39-5624-b3a0-eaba80315cb2'::uuid, NULL::uuid, 24693, 8562, '1- baby 40
2-carl 30
3-lia 19
4-sam 60
5-molly 80
6- justin 17
7-Ada 13', '2024-12-22T14:04:34Z'::timestamptz),
('4547d0aa-4860-5b93-a42d-be5ff2caa68e'::uuid, NULL::uuid, 24694, 8540, 'I''m Somalian', '2024-12-22T17:52:55Z'::timestamptz),
('a296976b-3eeb-54fe-97ab-0952fe4a7662'::uuid, NULL::uuid, 24695, 8562, 'I am from Somalia
I am Somalia', '2024-12-22T14:19:29Z'::timestamptz),
('62ac35d8-b610-5c20-a939-ecaa449e60cc'::uuid, NULL::uuid, 24695, 8540, 'I from Somali.
I''m Somalian', '2024-12-22T17:54:40Z'::timestamptz),
('159197a2-9f57-5abe-ad01-75707f4d7cb5'::uuid, NULL::uuid, 24695, 4683, 'I am from somalia ,i am somalian
Is that right my dear teacher', '2025-07-14T02:49:41Z'::timestamptz),
('77ab3baa-cbf7-5575-bac8-b80e0acb4bf2'::uuid, NULL::uuid, 24696, 8562, 'Italy=italian
Spain=spanish
Germany=German
Canada=canadian
America =American
Australia=Australia
China= chinese', '2024-12-23T12:32:22Z'::timestamptz),
('d40a986e-f4d6-5ffe-9a75-eb69d86e2083'::uuid, NULL::uuid, 24697, 6001, 'Hello! My name''s Ahmed, I am from Somalia and I am Somali.', '2025-02-27T22:41:34Z'::timestamptz),
('64adb76f-af0b-593f-bbd0-e9efd4b70252'::uuid, NULL::uuid, 24699, 8540, 'My grandfather is 75 years old', '2024-12-29T18:15:23Z'::timestamptz),
('fcf9646d-555a-5607-948c-64b71a47331d'::uuid, NULL::uuid, 24700, 8562, 'Thanks teacher', '2024-12-26T05:04:27Z'::timestamptz),
('4f8101b6-5c3d-5248-852b-57dd7e72d500'::uuid, NULL::uuid, 24701, 8562, 'Thanks teacher', '2024-12-27T14:11:11Z'::timestamptz),
('e7456849-79fe-5ae5-b972-7d279806f781'::uuid, NULL::uuid, 24703, 8562, 'Thanks teacher', '2024-12-28T05:42:42Z'::timestamptz),
('698e2e9b-e55c-5395-a3b4-9c839e2b4b16'::uuid, NULL::uuid, 24704, 8540, 'Day by day, my English is getting better.', '2024-12-30T18:36:19Z'::timestamptz),
('33aba205-5c61-537d-9653-0e9137f24ae9'::uuid, NULL::uuid, 24704, 8540, 'Thank you, my teacher.', '2024-12-30T18:38:55Z'::timestamptz),
('7343c1be-aa88-548b-b179-640cbd4d2e13'::uuid, NULL::uuid, 24706, 8540, 'Day by day, my English is getting better.
Thank you, my teacher.', '2024-12-30T18:56:50Z'::timestamptz),
('9f484b83-f1d8-5d6e-8d99-5efe1a28c51a'::uuid, NULL::uuid, 24711, 11240, 'waan fahmay', '2025-10-28T02:41:37Z'::timestamptz),
('48f30fed-5f8a-56e2-ba04-4a127197de1b'::uuid, NULL::uuid, 24718, 8540, 'This lesson is so good', '2025-01-07T17:59:14Z'::timestamptz),
('7cebc88f-b301-516a-8272-d3189fedcb4c'::uuid, NULL::uuid, 24731, 8975, 'What time is it', '2025-02-18T08:32:47Z'::timestamptz),
('ea7c9059-ae8d-531c-a6a1-274c6bf7de92'::uuid, NULL::uuid, 24992, 8682, 'Watched', '2025-01-02T19:17:39Z'::timestamptz),
('23ee7632-aa73-59f3-bd9e-0f29a9c3aa74'::uuid, NULL::uuid, 24993, 8682, 'Watched', '2025-01-02T19:25:04Z'::timestamptz),
('488eb45c-2d7e-5106-bebc-fb1f7077cd09'::uuid, NULL::uuid, 24994, 8682, 'Watched', '2025-01-02T19:28:22Z'::timestamptz),
('20f9aa53-449d-5f09-84fe-21debcd777aa'::uuid, NULL::uuid, 24995, 8682, 'Watched', '2025-01-02T19:32:50Z'::timestamptz),
('c2bc6ce5-2e3a-5f50-8545-e6841568061a'::uuid, NULL::uuid, 24996, 8682, 'Watched', '2025-01-02T19:37:11Z'::timestamptz),
('e07b455e-3043-5b26-93c8-5c78f9f8cce2'::uuid, NULL::uuid, 24997, 8682, 'Watched', '2025-01-02T19:46:47Z'::timestamptz),
('da25ecdd-80a9-5ac5-84ea-c84c4e4bbbef'::uuid, NULL::uuid, 24998, 8682, 'Watched', '2025-01-02T19:51:38Z'::timestamptz),
('e10374b0-f78a-5430-81ab-02bc91f0c400'::uuid, NULL::uuid, 24999, 8682, 'Watched', '2025-01-02T20:08:04Z'::timestamptz),
('de173f95-e318-5682-b058-35fbd71617c8'::uuid, NULL::uuid, 25000, 8682, 'Watched', '2025-01-02T20:14:35Z'::timestamptz),
('396da565-8e6b-52f0-bc8c-fcb01dbec844'::uuid, NULL::uuid, 25001, 8682, 'Watched', '2025-01-02T20:22:37Z'::timestamptz),
('dcaf9a63-1e35-5141-bc7a-6935f17b980b'::uuid, NULL::uuid, 25002, 8682, 'Wached', '2025-01-02T20:32:21Z'::timestamptz),
('746f88a5-2dae-5ca2-ac17-33f2839f3650'::uuid, NULL::uuid, 25003, 8682, 'Watched', '2025-01-02T20:46:25Z'::timestamptz),
('ffc8722a-c5cb-5ba8-8e93-9791abd66f04'::uuid, NULL::uuid, 25004, 8682, 'Watched', '2025-01-02T20:52:54Z'::timestamptz),
('d66d45f9-2a93-512e-b759-57f80d975d70'::uuid, NULL::uuid, 25005, 8682, 'Watched', '2025-01-02T20:55:24Z'::timestamptz),
('1a2d63ac-3799-56d2-ab33-414ae73810b4'::uuid, NULL::uuid, 25006, 8682, 'Watched', '2025-01-02T21:01:05Z'::timestamptz),
('03ff4fd2-5aed-549c-87c3-2915e29001dc'::uuid, NULL::uuid, 25008, 8682, 'Watched', '2025-01-03T05:16:49Z'::timestamptz),
('cad5bc1a-86bf-5cf3-becb-f076fbd58d1b'::uuid, NULL::uuid, 25455, 8436, 'excellent', '2024-12-06T17:56:06Z'::timestamptz),
('181e4a39-7a83-5c9e-9b42-57dfad18c147'::uuid, NULL::uuid, 25455, 8596, 'Very good', '2024-12-23T09:02:08Z'::timestamptz),
('3b87dbe1-8488-587d-b20d-c6d209633d86'::uuid, NULL::uuid, 25455, 9754, 'Masha alaah', '2025-05-28T08:49:47Z'::timestamptz),
('d4a4ce45-0470-591c-8449-7fce0e186128'::uuid, NULL::uuid, 25455, 11513, 'M.a ustaad', '2026-01-20T08:34:59Z'::timestamptz),
('be5a3159-c37e-58fb-ab00-6011fdd2d803'::uuid, NULL::uuid, 25455, 12198, 'Very interesting', '2026-08-02T08:45:16Z'::timestamptz),
('a895784a-1544-54fb-90b6-e59be4933f42'::uuid, NULL::uuid, 25456, 9189, 'Asc ustad ind fcntahay rajynah, aada u mahdsan tahay. Wxn rba ina ku weydiyo sualo', '2025-04-21T05:53:13Z'::timestamptz),
('bfacd599-9910-54e0-b933-732345bbfbe2'::uuid, 'a895784a-1544-54fb-90b6-e59be4933f42'::uuid, 25456, 8571, 'ustaad aadaa u mahadsantahay', '2025-05-31T17:15:30Z'::timestamptz),
('f64c0297-f67c-5f02-b1d2-4070aba8bf60'::uuid, NULL::uuid, 25456, 11513, 'ustaad abdirsaaq txn', '2026-01-20T08:59:40Z'::timestamptz),
('5d987343-2f00-57bb-931b-ae1ab45e298a'::uuid, NULL::uuid, 25457, 11513, 'ustaadi thank u', '2026-01-20T10:22:46Z'::timestamptz),
('483f9ebd-cf9b-5867-a0d3-dcb235efc704'::uuid, NULL::uuid, 25459, 11513, 'm.a ustaadi', '2026-01-20T10:48:35Z'::timestamptz),
('e9f9ef44-5d9f-5ac9-b3b2-eabd477d3525'::uuid, NULL::uuid, 25460, 11513, 'thanks teacher', '2026-01-20T12:00:26Z'::timestamptz),
('0f339657-3c31-5d36-9645-3078cf264fa1'::uuid, NULL::uuid, 25461, 11513, 'thanks ustaadi', '2026-01-21T08:26:42Z'::timestamptz),
('f743c54a-5ca0-5d66-b131-a105295e9ffb'::uuid, NULL::uuid, 25462, 11513, 'ustaadi thanks', '2026-01-21T08:37:44Z'::timestamptz),
('25c6ea25-5f6a-5c74-aac9-ef73d321193f'::uuid, NULL::uuid, 25463, 11513, 'thank u teacher', '2026-01-22T11:06:35Z'::timestamptz),
('10997c3e-8ea9-5c05-9496-361c919d48ec'::uuid, NULL::uuid, 25465, 11513, 'mahadsanid ustaadi', '2026-01-22T11:09:55Z'::timestamptz),
('ffc941d2-9931-5696-ac38-8ff039a8e881'::uuid, NULL::uuid, 25466, 11513, 'thanks ustadi', '2026-01-25T10:38:21Z'::timestamptz),
('1a9bffa9-8e6d-5809-9fbb-3e337b4e332d'::uuid, NULL::uuid, 25468, 11513, 'Macalin c/risaaq', '2026-01-27T10:44:29Z'::timestamptz),
('e29b5f1e-02c8-5916-8689-6017dd509b95'::uuid, NULL::uuid, 25469, 11513, 'thanks ustaadi 100/1000000', '2026-01-27T11:16:58Z'::timestamptz),
('eb1ed0e6-bfeb-590d-a8c4-2b6174eca121'::uuid, NULL::uuid, 25470, 11513, 'thanks ustaadi', '2026-02-02T10:34:14Z'::timestamptz),
('086d07ee-370b-5090-9d4f-c90f44e0091a'::uuid, NULL::uuid, 25471, 11513, 'm.a eng', '2026-02-02T10:54:24Z'::timestamptz),
('8de890ac-309c-515a-85b9-ef1f478d5157'::uuid, NULL::uuid, 25472, 11513, 'thanks ustaadi', '2026-02-03T09:38:53Z'::timestamptz),
('3395a32c-36fd-5e4c-a1ca-234df165c057'::uuid, NULL::uuid, 25473, 11513, 'teacher apdirisaq', '2026-02-03T10:20:08Z'::timestamptz),
('9cc08da8-a96d-5625-8c7b-7bd906a8dd91'::uuid, NULL::uuid, 25474, 11513, 'THANK U TEACHER', '2026-02-04T09:06:35Z'::timestamptz),
('053ed57d-e47c-504a-a003-5943f221b5b7'::uuid, NULL::uuid, 25475, 11513, 'Teacher Abdirisaq', '2026-02-05T10:35:35Z'::timestamptz),
('538b061b-4f7a-5c1d-8dee-c1facd685937'::uuid, NULL::uuid, 25476, 11513, 'Aad io aad ayan u fahmy teacher', '2026-02-05T10:55:25Z'::timestamptz),
('bfa71472-8b23-5320-8810-89d76c7f803f'::uuid, NULL::uuid, 25477, 11513, 'Thank you teacher', '2026-02-05T11:09:07Z'::timestamptz),
('8e929f7d-1d0d-53b3-a52a-90258820f553'::uuid, NULL::uuid, 25509, 8478, 'hi, dear teacher.
you started the lesson on unit 13 so what about others from unit 1 to 12', '2024-12-13T14:38:43Z'::timestamptz),
('edf64088-4b4e-571e-8a4b-812253d7bab3'::uuid, '8e929f7d-1d0d-53b3-a52a-90258820f553'::uuid, 25509, 1, 'Semester two Level 2 ayaad ka bilaawdey waxaa ka horeeyey course ah Semester one level 1 beginner hadaaney ku furnayn waad inaad furataaa nagala so xirir 610887755 wixi caawimad ddheraada', '2024-12-13T15:38:44Z'::timestamptz),
('63645628-d795-5a26-af74-1633a752cd5e'::uuid, NULL::uuid, 25509, 9158, 'Hi, dear teacher. you started the lesson on unit 13 so what about others from unit 1 to 12 .', '2025-03-06T14:50:29Z'::timestamptz),
('09fe7296-41fd-5ac3-9097-ca7267d4aa13'::uuid, NULL::uuid, 25511, 9158, 'He wakes', '2025-03-11T15:02:30Z'::timestamptz),
('fab6984b-d851-5d60-a7f1-6d150b27d97c'::uuid, NULL::uuid, 25511, 9158, 'You leave', '2025-03-11T15:03:41Z'::timestamptz),
('50086028-330b-5fbc-bb41-d742d99c6526'::uuid, NULL::uuid, 25511, 9158, 'I start', '2025-03-11T15:04:34Z'::timestamptz),
('97a963db-8ac2-59c0-a0a4-eb0e0ddff83c'::uuid, NULL::uuid, 25511, 9158, 'Ellen gets', '2025-03-11T15:05:50Z'::timestamptz),
('bbac51a7-256e-57f2-a0e4-7728db67040b'::uuid, NULL::uuid, 25511, 9158, 'Works', '2025-03-11T15:09:43Z'::timestamptz),
('ce6f8696-8ab0-50b7-99b3-19475973c8aa'::uuid, NULL::uuid, 25583, 5717, 'THERE IS NO- MA ISTICMAALI KARAA MAADAAMA SHARAXAAXA AAN KU JIRIN MAHADSANID', '2026-02-15T03:46:49Z'::timestamptz),
('e3e89175-e05e-5f5c-add4-2769f2ecc656'::uuid, NULL::uuid, 25608, 8516, 'Thnx tacher', '2025-01-05T05:47:38Z'::timestamptz),
('adff6e0e-0c4b-5517-b28a-f30153cf78fb'::uuid, NULL::uuid, 25612, 6670, 'thank you my teacher', '2025-09-23T14:51:51Z'::timestamptz),
('f6c419db-aff6-59e9-92e4-e5216546dc16'::uuid, NULL::uuid, 25701, 8700, 'Exercise kaani malaga shaqeynaaaa', '2025-01-06T09:16:03Z'::timestamptz),
('e954a097-cca8-575e-bad7-1db4ab8bd69d'::uuid, NULL::uuid, 25712, 8700, 'Exercise halkee kusoodiraaaa', '2025-01-06T09:49:56Z'::timestamptz),
('912fb276-0f39-5b4d-8218-35de734c88e2'::uuid, NULL::uuid, 26317, 8893, 'Thanks 😊', '2025-01-29T13:15:50Z'::timestamptz),
('59e4cfd9-a708-5021-b0df-396f55d6ae85'::uuid, NULL::uuid, 26317, 9189, 'Tnx', '2025-04-21T06:30:50Z'::timestamptz),
('7dd311f4-91cc-5d53-b47d-284592de9837'::uuid, NULL::uuid, 26317, 9239, 'mahadsanid ustaad', '2025-07-08T03:32:03Z'::timestamptz),
('0dcbbcab-ec33-52d0-8db6-c2833c8fb092'::uuid, NULL::uuid, 26317, 11513, 'cashar zeve wye ustaadi', '2026-01-20T09:26:40Z'::timestamptz),
('d94374c3-3410-53c8-b456-99b227c3ca18'::uuid, NULL::uuid, 26386, 6276, '5', '2025-03-09T17:33:17Z'::timestamptz),
('fea8555d-93f2-554d-b681-7465c5af89d8'::uuid, NULL::uuid, 26430, 6276, '5', '2025-03-13T09:57:11Z'::timestamptz),
('fdb03a83-5be7-553b-a84e-7b2588a60fc1'::uuid, NULL::uuid, 26944, 7215, 'ASC', '2024-10-09T18:40:13Z'::timestamptz),
('72dd19f9-a9f6-5aa2-a7cd-7e6d4dbf055b'::uuid, NULL::uuid, 26944, 7323, 'Asc', '2024-10-28T16:06:25Z'::timestamptz),
('afbd3aea-7768-595f-b65c-a00f9e831d43'::uuid, NULL::uuid, 26944, 8561, 'Aad ayan uga faa ideysanay.', '2024-12-19T07:33:46Z'::timestamptz),
('8d7c5fd7-a1ca-5ad2-8c2f-af739b990df1'::uuid, NULL::uuid, 26944, 8863, 'Iima soo baxayo coursku', '2025-01-24T03:52:10Z'::timestamptz),
('359e1f30-c8c6-57f4-8405-47a8dde36976'::uuid, NULL::uuid, 26944, 10444, 'Thanks that is very nice', '2025-09-03T06:56:53Z'::timestamptz),
('b04750b7-0230-5ac9-b707-e23ee2739d2d'::uuid, NULL::uuid, 26944, 10690, 'Thanks Ustaad', '2025-09-08T18:31:53Z'::timestamptz),
('16227040-f530-5ac9-b42a-8988195892f9'::uuid, NULL::uuid, 26952, 6678, 'Jasaakallaahu kheyr teacher ilaahay ha kuu barakeeyo cilmiga iyo caafimaadka', '2025-04-23T08:44:02Z'::timestamptz),
('1d5ce043-70c4-5c10-ac22-2856b0c863c4'::uuid, NULL::uuid, 26952, 10690, 'Ustaad mahdsanid si fican ayaa nogu kala dhigtay', '2025-09-09T16:12:20Z'::timestamptz),
('af4281ce-93b3-537e-86d7-a6b8608e8574'::uuid, NULL::uuid, 27096, 8682, 'watched', '2025-01-04T13:38:47Z'::timestamptz),
('31546956-171b-5c0a-b9e9-e92a4e7e6608'::uuid, NULL::uuid, 27097, 8682, 'watched', '2025-01-04T17:56:38Z'::timestamptz),
('be493367-8240-5349-9145-09874a5609a3'::uuid, NULL::uuid, 27097, 9004, 'fadlan essential file-kan noo soo gali  si aan u practice gareyno', '2025-02-16T11:39:15Z'::timestamptz),
('33750466-b829-5d18-b088-c8cc60e5d53e'::uuid, NULL::uuid, 27098, 8682, 'watched', '2025-01-04T18:09:40Z'::timestamptz),
('834bcb58-51c1-53b2-aa9e-639dcfcc6742'::uuid, NULL::uuid, 27099, 8682, 'Watched', '2025-01-05T14:18:35Z'::timestamptz),
('b8ec4341-f4a3-5f57-b5f0-e4af4fc072b8'::uuid, NULL::uuid, 27100, 8682, 'Watched', '2025-01-05T14:28:25Z'::timestamptz),
('8a23d244-33f4-5ba9-bdb7-f3c27ca4f600'::uuid, NULL::uuid, 27100, 9479, 'Well 5/5', '2025-04-29T09:53:47Z'::timestamptz),
('04f0b9ae-9bbc-57e2-99a6-d9e2955545af'::uuid, NULL::uuid, 27101, 8682, 'Watched', '2025-01-05T14:36:03Z'::timestamptz),
('a3e017b2-d4af-5e42-a56b-25a26c7f3f14'::uuid, NULL::uuid, 27102, 8682, 'Watched', '2025-01-05T14:39:10Z'::timestamptz),
('68b37b9a-8647-5fb2-99fd-14515d0d1458'::uuid, NULL::uuid, 27103, 8682, 'Watched', '2025-01-05T14:41:48Z'::timestamptz),
('97c955e2-e81b-59c1-b904-a25c17eaa442'::uuid, NULL::uuid, 27105, 8682, 'Watched', '2025-01-05T14:49:42Z'::timestamptz),
('a57c0b42-eae8-54af-84b6-131236bb7407'::uuid, NULL::uuid, 27106, 8682, 'Watched', '2025-01-05T14:52:00Z'::timestamptz),
('7b13aacf-a321-5e2a-a4b4-29e138e29950'::uuid, NULL::uuid, 27107, 8682, 'Watched', '2025-01-05T14:55:02Z'::timestamptz),
('61087a59-afaf-5e58-b53f-8fdf9dd0f2c5'::uuid, NULL::uuid, 27107, 9479, 'Dhamaan wax walba oo ku saabsan waad ku koobtay se sharaxaaddu waa mid high level ah kaliya qof yaqaan ayay revision ahaan u noqon kartaa qof kale se waa ku yara adkaanaysaa 
Thanks alot anyway', '2025-04-29T15:32:21Z'::timestamptz),
('591afb48-03f1-586f-9ce5-cae22938cbff'::uuid, NULL::uuid, 27108, 8682, 'Watched', '2025-01-05T14:56:55Z'::timestamptz),
('b3818042-9883-59ac-a2ab-cabf9529812a'::uuid, NULL::uuid, 27108, 9479, 'Thanks ustaad si wacan se uma sharaxna', '2025-04-29T16:58:35Z'::timestamptz),
('565342f2-50db-517d-bc63-168c938a68c7'::uuid, NULL::uuid, 27109, 8682, 'Watched', '2025-01-05T14:59:34Z'::timestamptz),
('ab64e5fe-1ee6-5bc4-b82e-ea21524c27e3'::uuid, NULL::uuid, 27109, 8682, 'Watched', '2025-01-05T15:00:39Z'::timestamptz),
('01b958da-0f3c-57ce-b8aa-b760f160196a'::uuid, NULL::uuid, 27110, 8682, 'Watched', '2025-01-05T18:57:15Z'::timestamptz),
('e6523b8e-999a-503f-ad33-dc4dac9e8ffd'::uuid, NULL::uuid, 27111, 8682, 'Watched', '2025-01-05T18:58:27Z'::timestamptz),
('2ee2ea74-0d19-5ae0-8084-bc2a9b984ce8'::uuid, NULL::uuid, 27112, 8682, 'Watched', '2025-01-05T18:59:27Z'::timestamptz),
('40a8d1bc-635e-5c22-a691-c2bcc5257cd0'::uuid, NULL::uuid, 27113, 8682, 'Watched', '2025-01-05T19:18:21Z'::timestamptz),
('91a6a830-f05b-59e4-80c7-120b21aaaf53'::uuid, NULL::uuid, 27114, 8682, 'Wached', '2025-01-06T09:25:46Z'::timestamptz),
('36bc22c5-f7c0-5e9a-aa82-1b5b71647e40'::uuid, NULL::uuid, 27115, 8682, 'Watched', '2025-01-06T09:27:00Z'::timestamptz),
('5ff5288e-d9ae-5b99-93dd-9dbbaad44725'::uuid, NULL::uuid, 27116, 8682, 'Watched', '2025-01-06T09:28:47Z'::timestamptz),
('cfaf6a45-9fa8-5ad6-9e3a-be3fa84a3dd7'::uuid, NULL::uuid, 27116, 9479, 'Daqiiqada 4:45mint xogaa waxaad moodaa waxii aad ka hadlaysay inaad ka gudubtay?!!!', '2025-05-17T12:10:16Z'::timestamptz),
('1b7d6864-8adc-5b70-81c3-c192e6f92f3e'::uuid, NULL::uuid, 27117, 8682, 'Watched', '2025-01-06T09:31:09Z'::timestamptz),
('e54a7e19-098e-5f0e-a1a9-43d589ccf1b1'::uuid, NULL::uuid, 27118, 8682, 'Watched', '2025-01-06T09:37:35Z'::timestamptz),
('05ece071-7d33-51b6-9b46-b47668e38688'::uuid, NULL::uuid, 27119, 8682, 'Watched', '2025-01-06T09:39:04Z'::timestamptz),
('5eba4832-049c-5226-9d5a-a7defff5275b'::uuid, NULL::uuid, 27120, 8682, 'Watched', '2025-01-06T09:40:53Z'::timestamptz),
('1d8be405-295d-5817-b2ed-15115f7effe6'::uuid, NULL::uuid, 27120, 8682, 'Watched', '2025-01-06T09:41:14Z'::timestamptz),
('48963c7a-0535-5a38-aa7f-bf943249d317'::uuid, NULL::uuid, 27698, 7528, 'Thanks', '2024-11-08T03:55:31Z'::timestamptz),
('3d8e4ed6-975b-5a6c-9945-8ab6160dae5b'::uuid, NULL::uuid, 27711, 7456, 'Thanks teacher', '2024-11-07T16:38:16Z'::timestamptz),
('27d4aeab-ff11-5a7f-8255-1a7f8c3428ff'::uuid, NULL::uuid, 27711, 7728, 'Thank you teacher', '2024-11-19T13:39:05Z'::timestamptz),
('0ff84543-3c41-5c1f-bf77-1f118935e9d4'::uuid, NULL::uuid, 27711, 5889, 'Welcome', '2024-11-21T12:27:49Z'::timestamptz),
('fc0b22c6-503d-55c2-8492-6983939dc273'::uuid, NULL::uuid, 27711, 8425, 'bookga asagoo PDF ah malahelayaa ustaad', '2024-12-03T12:14:52Z'::timestamptz),
('64e7c6bc-f010-5e69-9942-60bec9bedb0a'::uuid, 'fc0b22c6-503d-55c2-8492-6983939dc273'::uuid, 27711, 8516, 'Haaa anigaaba haaayo', '2024-12-14T07:01:59Z'::timestamptz),
('8244a466-4156-583a-973c-e28a6115d835'::uuid, NULL::uuid, 27711, 8574, 'Buuga halken ka helaa', '2024-12-19T15:13:07Z'::timestamptz),
('5d1b1b93-59b5-5454-aeb6-5acbf358eb6e'::uuid, NULL::uuid, 27711, 8588, 'Asc', '2024-12-21T12:03:56Z'::timestamptz),
('6f89b9ae-b97c-5bad-b999-ce688cc45949'::uuid, NULL::uuid, 27711, 8568, 'Thanks teacher', '2024-12-22T03:00:41Z'::timestamptz),
('a0772f30-7bf9-5b31-981e-e9d2b06f977f'::uuid, '3d8e4ed6-975b-5a6c-9945-8ab6160dae5b'::uuid, 27711, 8588, 'Asc', '2024-12-23T08:38:36Z'::timestamptz),
('64576adf-6600-5f4b-9ed1-7ab610074241'::uuid, 'a0772f30-7bf9-5b31-981e-e9d2b06f977f'::uuid, 27711, 1, 'wcs
nagala so xirir 610887755 wixi caawimaada', '2024-12-23T10:19:36Z'::timestamptz),
('7412635c-d6dd-5a6a-ba44-01d178b1cabc'::uuid, NULL::uuid, 27711, 8415, 'Ustaad wadmahadsantahay', '2025-01-03T08:30:18Z'::timestamptz),
('e528ea53-1ed5-5452-8f4e-78364c148ec1'::uuid, NULL::uuid, 27711, 8707, 'Waad mahad santahay teacher', '2025-01-05T10:24:13Z'::timestamptz),
('d234a3fd-76de-57a2-9760-5e0b4d19dbae'::uuid, NULL::uuid, 27711, 8715, 'Mahadsanid macalin', '2025-01-06T09:53:02Z'::timestamptz),
('a3554e5c-2f10-5c03-8068-694f69c8f3ed'::uuid, NULL::uuid, 27711, 8792, 'Thank you teacher', '2025-01-14T18:16:20Z'::timestamptz),
('bcd58e56-239c-51d8-b34a-b49a8c8d7173'::uuid, NULL::uuid, 27711, 8840, 'Thank you teacher', '2025-01-20T17:32:29Z'::timestamptz),
('cbc52f4a-2139-5e4c-81ca-dd92489bb2cc'::uuid, NULL::uuid, 27711, 8842, 'war waanu isdiiwaangeliney maxaa kale', '2025-01-21T07:53:13Z'::timestamptz),
('262af3d0-e40e-5e58-a121-94053ea8b406'::uuid, NULL::uuid, 27711, 9158, 'Mahadsanid', '2025-03-06T10:36:32Z'::timestamptz),
('1d732e87-11a8-5e60-8569-6babbec8737f'::uuid, NULL::uuid, 27712, 7604, 'Thanks teacher', '2024-11-09T18:48:52Z'::timestamptz),
('1fd95845-a2a5-5b0b-ae69-cd987c501653'::uuid, '1d732e87-11a8-5e60-8569-6babbec8737f'::uuid, 27712, 7697, 'Waa fahmi la ahay', '2024-11-13T13:37:16Z'::timestamptz),
('66db7aa2-7617-539d-98dc-5aea2aca674f'::uuid, NULL::uuid, 27712, 7728, 'Good lesson', '2024-12-02T04:02:29Z'::timestamptz),
('96792d6c-f5b4-5444-8381-119ce829720b'::uuid, NULL::uuid, 27712, 8562, 'Bookaga xage ka hela ustad', '2024-12-18T10:14:41Z'::timestamptz),
('bf79d6bd-844a-55f2-b410-9c66d68e8340'::uuid, NULL::uuid, 27712, 8568, 'Thank you teacher', '2024-12-22T03:05:21Z'::timestamptz),
('2cfd942e-a2fe-5d6f-a8e8-02e655430a5f'::uuid, '1d732e87-11a8-5e60-8569-6babbec8737f'::uuid, 27712, 8630, 'Thnks A lot My Teacher', '2024-12-27T09:24:26Z'::timestamptz),
('3ffab409-67ca-512a-b607-fd09a247a31e'::uuid, NULL::uuid, 27712, 8715, 'Audios xage ka helaa', '2025-01-09T08:36:51Z'::timestamptz),
('94378d8d-8d05-5796-8711-80de1a8b9377'::uuid, NULL::uuid, 27712, 9235, 'Buuga intee kala soo dagaa', '2025-03-13T18:31:09Z'::timestamptz),
('1ad80031-e98b-54f4-b08d-4df45737c0a7'::uuid, NULL::uuid, 27712, 9684, 'Book xagee ka kla dagaaa', '2025-05-08T14:19:08Z'::timestamptz),
('1d6bad77-d823-527a-ba09-61091ad8b10f'::uuid, NULL::uuid, 28207, 8631, 'Finished selection', '2025-02-20T08:09:41Z'::timestamptz),
('113ccb56-80c0-5f83-8f76-b76abc3f41ef'::uuid, NULL::uuid, 28210, 9770, 'Ares typ tool wuxu iso qora 
You must click on a non-compound non-masking path to create text in side a path', '2025-06-02T04:13:18Z'::timestamptz),
('18a42101-4ff1-5450-9a32-6fe71414e93f'::uuid, NULL::uuid, 28213, 8631, 'Asc', '2025-02-27T11:33:26Z'::timestamptz),
('ac48295d-be69-581f-8fa2-b4d178b7ecdd'::uuid, NULL::uuid, 28216, 11435, 'ustad trace image ima shaqeynayo madow buu noqona  sawirka dhan', '2026-04-12T12:24:00Z'::timestamptz),
('27813f63-356f-5cba-b3aa-129fe1d01cd4'::uuid, NULL::uuid, 28380, 10555, 'Mnshllh engineer alle hakuuziyaadiyo  cilmigaad noosoo hibaysay ustaad', '2025-09-03T07:08:18Z'::timestamptz),
('837ec577-f432-5773-8e6c-aec9a2a7234b'::uuid, '27813f63-356f-5cba-b3aa-129fe1d01cd4'::uuid, 28380, 10555, 'Waa cashar aannubaahnaa rujtii', '2025-09-03T11:20:27Z'::timestamptz),
('55a90e18-0220-59e6-ada1-98034c79c01d'::uuid, NULL::uuid, 28380, 11945, 'Waa cashar aad muhiim u ah mahadsanid  Engr Hanad', '2026-05-16T07:18:36Z'::timestamptz),
('7037de5c-f5e6-5241-a06d-961fd9f21cf9'::uuid, NULL::uuid, 28381, 10555, 'Good lesson teacher', '2025-09-04T03:08:47Z'::timestamptz),
('36057617-afc2-5cee-ae0a-d028913bc76b'::uuid, '7037de5c-f5e6-5241-a06d-961fd9f21cf9'::uuid, 28381, 10555, 'Marka aan qaato cashar  waxa uu iisoo qorayaa back lesson', '2025-09-04T03:09:50Z'::timestamptz),
('75266681-06fd-57c5-8da3-4af6f6f01248'::uuid, NULL::uuid, 28381, 11945, 'M.a waa cashar aad muhiim u ah', '2026-05-16T16:06:11Z'::timestamptz),
('d143d7ee-5a0d-5361-8e54-c9214254cdca'::uuid, NULL::uuid, 28382, 10555, 'Ustaad isax runbtii waan kuqanacsanahay Kuna farax sanahay qaadashada courseskan', '2025-09-17T11:25:47Z'::timestamptz),
('18c94ae2-6f8e-5f45-9f66-74bb40839dcc'::uuid, 'd143d7ee-5a0d-5361-8e54-c9214254cdca'::uuid, 28382, 10555, 'Cashar mcn oo xiisi badan', '2025-09-17T11:26:24Z'::timestamptz),
('bd63971b-3961-52dd-871b-515f02a51021'::uuid, NULL::uuid, 28382, 11945, 'Wow amazing lecture', '2026-05-16T16:30:39Z'::timestamptz),
('1a0ceee2-78e5-5d8a-b954-13a6d112ac18'::uuid, NULL::uuid, 28383, 11945, 'Wow best lecture', '2026-05-16T16:38:25Z'::timestamptz),
('1ebebc2d-b189-540a-bc19-0a7dcf853ed7'::uuid, NULL::uuid, 28384, 11945, 'Wow very important', '2026-05-16T17:45:21Z'::timestamptz),
('6cecfec2-441b-5b4b-9d7b-279bfd2354dc'::uuid, NULL::uuid, 28387, 11945, 'Very nice lacture', '2026-05-28T03:37:45Z'::timestamptz),
('a7c2591c-59ca-5695-b0c8-a790bc5579bf'::uuid, NULL::uuid, 28388, 11945, 'Best lacture', '2026-05-28T03:46:09Z'::timestamptz),
('08009c47-10fd-51bc-8613-321a57b437e9'::uuid, NULL::uuid, 28389, 11945, 'M.a waa cashar qurux badan', '2026-05-17T15:46:24Z'::timestamptz),
('e864c09b-a565-540c-94e0-21ba4213b0a0'::uuid, NULL::uuid, 28391, 11945, 'Wow amazing lesson', '2026-05-14T14:40:54Z'::timestamptz),
('b0192355-2227-5e3e-a62f-c31c132e6488'::uuid, NULL::uuid, 28392, 11945, 'M.a waa cashar mihiim ah marka lajoogo HRM', '2026-05-14T14:42:18Z'::timestamptz),
('88096384-2bd0-5204-a69c-42a8a2bc5721'::uuid, NULL::uuid, 28393, 11945, 'Very important lesson', '2026-05-14T14:44:31Z'::timestamptz),
('1c8f3426-c41c-5909-a7b9-58f56c61a79a'::uuid, NULL::uuid, 28393, 11945, 'Very nice', '2026-05-14T15:58:30Z'::timestamptz),
('b7fb9122-3bb4-521c-88ec-f4ce9ef547ed'::uuid, NULL::uuid, 28394, 11945, 'M.a weeye', '2026-05-14T16:28:31Z'::timestamptz),
('8aebb41c-3dec-572b-8067-606cb9b75a28'::uuid, NULL::uuid, 28395, 11945, 'Wow nice', '2026-05-15T03:01:25Z'::timestamptz),
('34fbceef-2c63-567b-b093-18226fbb0fc8'::uuid, NULL::uuid, 28396, 11945, 'Quality is very important', '2026-05-15T03:11:21Z'::timestamptz),
('eb794b9a-7460-5eab-a65f-08d3f026da8c'::uuid, NULL::uuid, 28398, 11945, 'Good lesson', '2026-05-15T08:24:20Z'::timestamptz),
('2027673b-46dc-5a0a-af27-ccc66eb54211'::uuid, NULL::uuid, 28399, 11945, 'Wow very important', '2026-05-15T08:38:58Z'::timestamptz),
('d95bfd52-c435-50ee-a536-0f773dacbb29'::uuid, NULL::uuid, 28400, 11945, 'SBC-soil bearing capacity', '2026-05-15T08:42:18Z'::timestamptz),
('139401d5-7059-519e-a4e3-32ee07cba60e'::uuid, NULL::uuid, 28400, 11945, 'Water table content', '2026-05-15T08:43:49Z'::timestamptz),
('4d5afda9-0e06-5b82-8bfd-296df97e20e3'::uuid, NULL::uuid, 28401, 11945, 'Very important lecture', '2026-05-15T09:08:19Z'::timestamptz),
('b1d1d90d-5cb9-5855-bf33-b48e4b5746da'::uuid, NULL::uuid, 28402, 11945, 'AMAZING LECTURE', '2026-05-15T15:43:28Z'::timestamptz),
('2ad0ae3f-9c52-596d-9b11-a741ba98e518'::uuid, NULL::uuid, 28402, 11945, 'CO2', '2026-05-15T15:45:52Z'::timestamptz),
('c0b578a5-e7b8-5210-86ba-fbd485b8cb1a'::uuid, NULL::uuid, 28402, 11945, '12 principles of engineering', '2026-05-15T15:49:14Z'::timestamptz),
('4a395e37-ffd0-54ca-898b-22a60bbec8ce'::uuid, NULL::uuid, 28404, 11945, 'Important lecture', '2026-05-15T15:55:28Z'::timestamptz),
('8878dd79-350e-5430-8a77-d915aba1f834'::uuid, NULL::uuid, 28405, 11945, 'Very important', '2026-05-15T16:08:30Z'::timestamptz),
('d31054bd-34e4-5cde-a2c7-1b75cf0d3804'::uuid, NULL::uuid, 28406, 11945, 'Good lecture', '2026-05-15T16:15:43Z'::timestamptz),
('aae84142-c90d-51fe-bd68-5542f1668673'::uuid, NULL::uuid, 28407, 11945, 'Wow amazing course', '2026-05-15T16:25:15Z'::timestamptz),
('3198a5b8-7deb-5b78-a36a-dc1cb5567b39'::uuid, NULL::uuid, 28569, 10201, 'hi', '2025-07-10T18:27:49Z'::timestamptz),
('93c955a7-9021-59f1-9d56-eb2ffcf93132'::uuid, '3198a5b8-7deb-5b78-a36a-dc1cb5567b39'::uuid, 28569, 10201, 'hello everybody', '2025-07-10T18:28:39Z'::timestamptz),
('98094783-896d-519e-8aee-2cd746187455'::uuid, NULL::uuid, 28775, 8682, 'watched', '2025-01-06T11:09:11Z'::timestamptz),
('938c78f4-7277-5355-8767-a90921a2578e'::uuid, NULL::uuid, 28776, 8682, 'watched', '2025-01-06T11:53:40Z'::timestamptz),
('55a16180-855a-5484-aedc-34bb56547867'::uuid, NULL::uuid, 28777, 8682, 'watched', '2025-01-06T11:59:26Z'::timestamptz),
('e92c85d3-d13d-5203-a6b6-bc2592f3f94c'::uuid, NULL::uuid, 28780, 8682, 'watched', '2025-01-15T08:44:58Z'::timestamptz),
('36849c04-6b64-5e1a-97de-132cb58a7538'::uuid, NULL::uuid, 28781, 8682, 'watched', '2025-01-15T08:47:55Z'::timestamptz),
('ab44ade9-9692-5ffc-b84b-ef95a4e0f1c4'::uuid, NULL::uuid, 28782, 8682, 'watched', '2025-01-15T08:54:21Z'::timestamptz),
('cbf5ccd4-4cb8-55e3-b1cd-9c787a4b9c35'::uuid, NULL::uuid, 28783, 8682, 'watched', '2025-01-15T09:01:03Z'::timestamptz),
('60a3e2f4-9dad-560a-be2e-27706062ffc9'::uuid, NULL::uuid, 28784, 8682, 'watched', '2025-01-16T10:16:28Z'::timestamptz),
('1aba1131-29cb-5e8f-a2d6-9b898175f72d'::uuid, NULL::uuid, 28786, 8682, 'watched', '2025-01-20T07:06:45Z'::timestamptz),
('473efa14-a4be-532b-9494-b945b1dabdd2'::uuid, NULL::uuid, 28787, 8682, 'watched', '2025-01-20T07:17:06Z'::timestamptz),
('8e7d4a0d-f8a7-5566-9f6a-20a8218ff103'::uuid, NULL::uuid, 28788, 8682, 'watched', '2025-01-20T07:38:36Z'::timestamptz),
('536ffe85-4bcf-558a-8942-15eb29595b5a'::uuid, NULL::uuid, 28875, 8039, 'It doesn''t work so specify the first step.', '2024-11-24T11:57:20Z'::timestamptz),
('0d2de150-1625-51bb-91a1-021686802556'::uuid, NULL::uuid, 29151, 8682, 'Watched', '2025-01-06T09:51:14Z'::timestamptz),
('24ef0789-9a2f-5006-af53-409253eb7a3d'::uuid, NULL::uuid, 29151, 8799, 'That is great, is there apply to Health related Data', '2025-01-15T07:56:34Z'::timestamptz),
('4f1009f5-46b5-5759-9336-a1a1a8841355'::uuid, NULL::uuid, 29151, 9652, 'It is useful lesson', '2025-05-01T16:56:21Z'::timestamptz),
('a366e552-1a85-59e6-9958-e15873c99cd0'::uuid, NULL::uuid, 29225, 11945, 'Important', '2026-06-01T13:22:13Z'::timestamptz),
('01eb5414-83de-510b-89cd-2939e605d3c0'::uuid, NULL::uuid, 29226, 11945, 'Best lecture', '2026-06-01T13:36:32Z'::timestamptz),
('de5b6e50-f383-5cae-8a10-1b268317b443'::uuid, NULL::uuid, 29227, 11945, 'Wow bes lecture', '2026-06-01T13:43:46Z'::timestamptz),
('c443ea2e-4d01-50d4-b1db-22ea5fd1ea1f'::uuid, NULL::uuid, 29228, 11945, 'Best section', '2026-06-01T13:56:15Z'::timestamptz),
('86ab103e-5301-5f0d-ad51-cc1714157293'::uuid, NULL::uuid, 29230, 11945, 'Good', '2026-06-01T13:58:00Z'::timestamptz),
('5f1d635e-fb49-5eaa-81a6-db9caed6d20c'::uuid, NULL::uuid, 29231, 11945, 'Excellent', '2026-06-01T14:23:53Z'::timestamptz),
('1eaa514b-639f-5bd9-9403-1766b111396f'::uuid, NULL::uuid, 29232, 11945, 'Wow best one lecture', '2026-06-01T14:29:48Z'::timestamptz),
('532bdd3b-282b-579b-9470-051722b32033'::uuid, NULL::uuid, 29233, 11945, 'Goo lecture', '2026-06-01T14:42:38Z'::timestamptz),
('0ba9e56c-9f87-50a1-b1c2-fb48d2160108'::uuid, NULL::uuid, 29234, 11945, 'Bes lecture', '2026-06-01T14:50:46Z'::timestamptz),
('b7665f53-3d81-5d2b-ba42-b4d9d123d842'::uuid, NULL::uuid, 29235, 11945, 'Good guidine', '2026-06-01T15:00:05Z'::timestamptz),
('e30680a9-2486-5b23-bb54-8b50e468b503'::uuid, NULL::uuid, 29236, 11945, 'Good lecture', '2026-06-01T15:02:46Z'::timestamptz),
('07296ac4-23ae-54a1-b102-a2b51d575a4b'::uuid, NULL::uuid, 29239, 11945, 'Amazing lecture', '2026-06-01T15:57:51Z'::timestamptz),
('727bd38f-80ef-5c7c-a9b8-dccd9ec3a1e2'::uuid, NULL::uuid, 29240, 11945, 'Wow best lecture', '2026-06-01T16:13:04Z'::timestamptz),
('605f5918-65bd-579b-8f61-ee5fe7d4c023'::uuid, NULL::uuid, 29241, 11945, 'Include crane using slab concrating', '2026-06-01T16:28:23Z'::timestamptz),
('591039bc-32ef-5e3c-9804-b0bb859d6fd0'::uuid, NULL::uuid, 29243, 11945, 'Best one', '2026-06-02T03:10:48Z'::timestamptz),
('b681d5b4-b51a-58e8-a5bb-6b5fcc809d6d'::uuid, NULL::uuid, 29244, 11945, 'Best', '2026-06-02T03:18:46Z'::timestamptz),
('268aedc6-ec99-58d0-9de6-70ce3489052e'::uuid, NULL::uuid, 29245, 11945, 'Wow', '2026-06-02T03:20:42Z'::timestamptz),
('81ba6e05-04e4-5c57-a2f2-89078965402c'::uuid, NULL::uuid, 29246, 11945, 'Very important', '2026-06-02T03:25:24Z'::timestamptz),
('5b45e8ad-6e6e-5ffe-8cd7-c405a95275c2'::uuid, NULL::uuid, 29247, 11945, 'Important', '2026-06-02T03:31:09Z'::timestamptz),
('8842d933-e839-5eb2-8690-78662a7c6867'::uuid, NULL::uuid, 29248, 11945, 'Good', '2026-06-02T03:36:36Z'::timestamptz),
('1eaf4d44-a3f5-5bc0-9852-16579c964d85'::uuid, NULL::uuid, 29249, 11945, 'Excellent', '2026-06-02T03:38:41Z'::timestamptz),
('267f3ff3-45ec-5cbd-9f4f-74ca2739f2bf'::uuid, NULL::uuid, 29250, 11945, 'Best section', '2026-06-02T03:41:59Z'::timestamptz),
('a0130581-4a35-50b0-962c-a6f96a62e086'::uuid, NULL::uuid, 29253, 11945, 'Best lecture', '2026-06-02T03:52:33Z'::timestamptz),
('9f59abc1-454a-5bdb-afdc-894cc6c1a876'::uuid, NULL::uuid, 29254, 11945, 'Importan AR/VR', '2026-06-02T03:57:47Z'::timestamptz),
('b29805f1-b604-5dba-86f6-d063a42a8345'::uuid, NULL::uuid, 29255, 11945, 'Bes AR', '2026-06-02T03:59:07Z'::timestamptz),
('f967febe-0e9e-5075-ab96-2e4fc6cdf8d6'::uuid, NULL::uuid, 29256, 11945, 'Amazing course', '2026-06-02T05:37:40Z'::timestamptz),
('569fcefb-e06f-54e8-8b0e-70e13a5d1543'::uuid, NULL::uuid, 29432, 1872, 'HAA', '2025-02-01T11:07:10Z'::timestamptz),
('f8d4a9ad-2497-54e6-b269-1e4360863254'::uuid, NULL::uuid, 29463, 5721, 'thanks teacher', '2025-02-15T08:10:56Z'::timestamptz),
('3f507d40-2bfc-50e9-9794-c293c7b308dd'::uuid, NULL::uuid, 29529, 11945, 'Best course everseen', '2026-05-30T09:07:52Z'::timestamptz),
('19adf5a7-1554-5b2e-be6e-e5107eb50972'::uuid, NULL::uuid, 29530, 11945, 'Best lesson', '2026-05-30T09:17:16Z'::timestamptz),
('ba9e8816-a633-50cb-a490-f709da59596c'::uuid, NULL::uuid, 29531, 11945, 'M.a best lecture', '2026-05-30T13:04:45Z'::timestamptz),
('16bd30c0-312f-5b78-8cda-5f7cf664b0c4'::uuid, NULL::uuid, 29535, 11945, 'Wow best engineer', '2026-05-30T13:22:43Z'::timestamptz),
('1381faab-6088-5d37-9e12-e0bb3a762f35'::uuid, NULL::uuid, 29542, 11945, 'Wow', '2026-05-30T13:50:33Z'::timestamptz),
('0a228cd5-16a0-5e76-8627-90a62267f628'::uuid, NULL::uuid, 29548, 11945, 'Wow best', '2026-05-30T14:07:52Z'::timestamptz),
('77ac0499-bcf6-5139-b6c6-fb028ca34ee1'::uuid, NULL::uuid, 29549, 11945, 'Best section', '2026-05-30T14:35:17Z'::timestamptz),
('27b6477f-8b02-50cb-8b2f-fa5ae38418eb'::uuid, NULL::uuid, 29554, 11945, 'Best lecture', '2026-05-30T14:52:37Z'::timestamptz),
('f54970dc-40e5-57e0-b50d-39d1fdfafda8'::uuid, NULL::uuid, 29555, 11945, 'Bes lecture', '2026-05-30T15:01:31Z'::timestamptz),
('0c8b4f38-dc5f-5fb6-b4f1-9f8300bc667a'::uuid, NULL::uuid, 29556, 11945, 'Legal disputes/workers rights', '2026-05-30T15:05:01Z'::timestamptz),
('27ad4b34-2371-51d9-a6fc-4a78304696ec'::uuid, NULL::uuid, 29557, 11945, 'Best section', '2026-05-30T15:07:41Z'::timestamptz),
('db7ec58a-1c68-5eb5-b5cd-12b5bc49c417'::uuid, NULL::uuid, 29561, 11945, 'This course is crucial for engineering industries', '2026-05-30T16:14:01Z'::timestamptz),
('968404ee-7efb-5e0a-ab8b-1756aea50f23'::uuid, NULL::uuid, 29735, 8631, 'Asc teach', '2024-12-27T18:34:39Z'::timestamptz),
('d607773e-69aa-5915-b43d-92e88dc68ca4'::uuid, NULL::uuid, 30430, 8682, 'Watched', '2025-01-03T14:26:39Z'::timestamptz),
('8d94496a-70e9-5419-b4dc-bd7055a4ed84'::uuid, 'd607773e-69aa-5915-b43d-92e88dc68ca4'::uuid, 30430, 9479, 'Watch', '2025-04-06T11:51:38Z'::timestamptz),
('6cb74cd7-d576-57c0-bb43-e99ee6cf2d40'::uuid, NULL::uuid, 30432, 8682, 'watched', '2025-01-02T14:31:14Z'::timestamptz),
('898714f9-0131-52e3-90ed-639a4ce98d0e'::uuid, NULL::uuid, 30499, 6563, 'Waa cashir dhaxal gal ah runtii. Mahadsanid Ustaad', '2025-03-26T21:41:14Z'::timestamptz),
('d05e414d-b173-5fdf-8b1f-2faf404a0952'::uuid, NULL::uuid, 30500, 7197, 'How pandas is used in python?', '2025-02-10T16:24:39Z'::timestamptz),
('a2ad8ed8-d5ca-576b-93c5-76210a2da11d'::uuid, NULL::uuid, 30500, 7197, 'How pandas is used in python?', '2025-02-10T16:25:34Z'::timestamptz),
('720f786e-178c-563c-a523-ff9a44fbcbf1'::uuid, NULL::uuid, 30502, 6584, 'm.a wlhi section good intorduction ayan ku qaadanay thank ustaad', '2025-02-01T08:34:59Z'::timestamptz),
('33f1ba6d-66f0-52b1-81c7-d7738592104e'::uuid, NULL::uuid, 30502, 9479, '10/10', '2025-06-01T17:42:54Z'::timestamptz),
('79078c3c-ff16-5534-9733-07e867ae8248'::uuid, NULL::uuid, 30506, 9479, '10/10', '2025-06-08T12:38:32Z'::timestamptz),
('b1682027-796f-5312-8baa-d6f07dc628cb'::uuid, NULL::uuid, 30508, 6584, 'lkn ustaad new predcition ma sameynin inaa new feature aan so tuurno oo results no target noso predict gareeyo', '2025-02-02T08:56:23Z'::timestamptz),
('8b380122-ffae-5bba-be25-4222a493adf7'::uuid, NULL::uuid, 30583, 8682, 'Watched', '2025-01-03T05:20:04Z'::timestamptz),
('a3143106-6452-524e-9715-48dc8fe584cc'::uuid, NULL::uuid, 30584, 8682, 'Watched', '2025-01-03T05:28:24Z'::timestamptz),
('c457cfcd-2daf-5f5d-8ff3-36ae45ce2e04'::uuid, NULL::uuid, 30584, 8682, 'Watched', '2025-01-03T06:25:05Z'::timestamptz),
('a40dc14e-6943-5ae2-a1f8-afd15295a260'::uuid, NULL::uuid, 30607, 8682, 'waa la degey file', '2025-01-02T15:44:54Z'::timestamptz),
('c3ad1d5d-1b52-5aed-8228-ce0e15967cfa'::uuid, NULL::uuid, 30607, 8682, 'file downloaded', '2025-01-02T15:54:45Z'::timestamptz),
('a946fb49-4d84-58b5-8ae9-1b3a046011fa'::uuid, NULL::uuid, 30612, 8682, 'watched', '2025-01-02T14:38:16Z'::timestamptz),
('dcb0022c-5203-5ed9-afc2-273cfd81e4e1'::uuid, NULL::uuid, 31457, 7013, 'Aad  u fahmay Mhadsanid', '2025-02-12T08:45:58Z'::timestamptz),
('655419a7-a357-5aba-8625-8704de29eb05'::uuid, NULL::uuid, 31457, 4561, 'I really enjoyed this', '2025-02-18T06:52:37Z'::timestamptz),
('1b56e628-9bf1-5e9f-8d4f-f2cea737af1f'::uuid, NULL::uuid, 31457, 8516, 'I''m from somalia', '2025-04-05T16:12:35Z'::timestamptz),
('79dc8951-e126-5ff4-b24d-822de5d25f23'::uuid, NULL::uuid, 31464, 9393, 'wali maanan dagsan buuwaagtii sababo laxariira technical issue', '2025-03-25T01:10:45Z'::timestamptz),
('1f3a46a7-9e76-5d50-8c08-eda00b9161ab'::uuid, NULL::uuid, 31586, 8516, 'What a good interesting lesson', '2025-05-31T18:54:40Z'::timestamptz),
('96d84646-db9d-5b10-85f8-ac1bfe9d3d7f'::uuid, NULL::uuid, 31779, 9734, 'asc macalin abdinuur waa arday cusub oo ku soobiiray ardaydaada
magacayguna waa ustaad ahmed abdirsak', '2025-05-22T19:31:11Z'::timestamptz),
('6fd05ddf-cfd8-59f1-8857-0f6c636abd95'::uuid, NULL::uuid, 31779, 10305, 'Run ahaantii data analysis aad ayay u xiiso u leedahay ustad', '2025-07-26T05:34:15Z'::timestamptz),
('3ccde108-1993-551b-a57c-b1cb535b5fb1'::uuid, NULL::uuid, 31781, 10305, 'Really data analysis Course its Amazing', '2025-07-26T07:28:30Z'::timestamptz),
('86476a56-ba2d-53e6-88d9-b0126f994fb7'::uuid, NULL::uuid, 31783, 11145, 'Asc
Ustaad waxaan idiin soo jeedin lahaa laba arrin oo kala ah sidan.
1.in casharadda muuqalka ah la soo raaciyo Pdf.
2.In xirfadaha lagu soo darro database excel ah', '2025-10-12T03:12:33Z'::timestamptz),
('74b4cc7a-1f4d-5755-b8ee-0b8fc7610229'::uuid, NULL::uuid, 31784, 11145, 'Casharadda ka soo dhiga pdf', '2025-10-14T17:50:56Z'::timestamptz),
('7a7c3df4-c147-58a6-8f1c-08f02a9c245b'::uuid, NULL::uuid, 32841, 10528, 'completed', '2025-08-30T09:22:37Z'::timestamptz),
('6b646a2b-82d0-5c6b-95bf-4df8c577d6e5'::uuid, NULL::uuid, 32846, 6298, 'Asc Ustaad Abdishakuur waan kaaga mahadcelinaa dadaalkaaga. hal weydiimo ayaan ka qabaa casharkan oo la xiriirta data modeling strategies-ka markii xiriir loo samaynaayo 2 Table waxaa la eegaa columnka ay wadaagaan gartay. su''aasha taagan waxa ay tahay xogtu waxa ay noqonaysaa 2 midkood Quantitative ama Qualitative data. xiriirka la samaynaayo ma waxaa lagu salaynayaa Quantitative data ( Numbers) mise Qualitative (non-numbers)?', '2025-07-21T13:53:38Z'::timestamptz),
('19913d20-ce45-55ec-b104-1e00a21fd4f4'::uuid, NULL::uuid, 32849, 9369, 'waxaa larabay xogtan inaad ku soo darto models si aan practice usameno', '2025-09-15T10:20:27Z'::timestamptz),
('c6342a95-1faa-502d-89ec-8770292f2ec2'::uuid, NULL::uuid, 32850, 6298, 'Asc Ustaad waad ku mahadsan tahay sidaad inoogu hagar baxday. weydiin baan qabaa: New column waa in column lagu soo daro Table-kaaga adiga oo qaacido ku abuuraayo, halka New measure uu yahay Qaacido Xisaabeed aan Table-kaaga lagu darayn sow maaha Ustaad.', '2025-04-01T05:24:51Z'::timestamptz),
('7da908d1-d698-5ff7-9543-7c5c97d092ce'::uuid, NULL::uuid, 32850, 6298, 'Asc Ustaad waad ku mahadsan tahay sidaad inoogu hagar baxday. weydiin baan qabaa: New column waa in column lagu soo daro Table-kaaga adiga oo qaacido ku abuuraayo, halka New measure uu yahay Qaacido Xisaabeed aan Table-kaaga lagu darayn sow maaha Ustaad.', '2025-04-01T05:25:57Z'::timestamptz),
('4688f789-c0a8-5a7a-adf7-a33256e2970d'::uuid, NULL::uuid, 32850, 10376, 'Asc Ustaad. Xogta ama Data aad Practice-ga ku Sameyneyso xageen ka Helaa?', '2025-10-08T10:59:54Z'::timestamptz),
('b175e60f-ada6-5341-a6b3-f30132dd4852'::uuid, NULL::uuid, 32853, 7197, 'I need the dataset for practice. Where can I get the dataset?', '2025-08-05T06:18:30Z'::timestamptz),
('d76d52ca-d938-5e50-9ac5-238c2e91c83e'::uuid, NULL::uuid, 32861, 9369, 'BOWER BI ACCOUNT SAMESA IDHAHAA', '2025-11-29T19:29:10Z'::timestamptz),
('d70cc8cb-3199-5346-84cc-96951c48400a'::uuid, NULL::uuid, 32870, 7197, 'How can we share the dashboard?', '2025-09-15T12:11:32Z'::timestamptz),
('529e9aa8-248e-515c-8af8-d614663026ad'::uuid, NULL::uuid, 32949, 9834, 'Gokd', '2025-06-05T10:09:15Z'::timestamptz),
('e3a9023f-e113-5a65-aa49-9d6e83b7a2bd'::uuid, NULL::uuid, 32967, 8516, 'M.a', '2025-06-11T11:27:23Z'::timestamptz),
('fe56d7f2-d399-5337-a97c-71b85ba7710b'::uuid, NULL::uuid, 33415, 9321, 'I interesting  this course', '2025-03-15T18:21:53Z'::timestamptz),
('5933eac1-5362-5df6-8a45-bfccdd853236'::uuid, NULL::uuid, 33415, 9292, 'Alxamdulillah waxan rajaynayaa fursadan inaan kafaidaysto', '2025-03-15T18:24:06Z'::timestamptz),
('7eb71cef-97e5-51b4-ae7a-c9a27b5b4e19'::uuid, NULL::uuid, 33415, 9309, 'I interesting this course', '2025-03-15T18:32:08Z'::timestamptz),
('1b51e001-dea5-5f68-87c1-51e9eab11933'::uuid, NULL::uuid, 33415, 9272, 'I thanks to you', '2025-03-15T18:38:36Z'::timestamptz),
('7fac5344-bb55-5644-b5fa-470391db7f89'::uuid, NULL::uuid, 33415, 9343, 'Alxm aad u xisenayy wana helay', '2025-03-15T18:52:26Z'::timestamptz),
('6ab617d8-3ce2-5e95-9892-418c692f4140'::uuid, NULL::uuid, 33415, 9333, 'Thank''s alot', '2025-03-15T18:55:01Z'::timestamptz),
('f224ad96-fb01-587c-aa92-9c1678fcbf34'::uuid, NULL::uuid, 33415, 9298, 'Mahadsanidiin', '2025-03-15T18:56:26Z'::timestamptz),
('64439f07-056d-54a4-aa9b-38dbb8f37fec'::uuid, '1b51e001-dea5-5f68-87c1-51e9eab11933'::uuid, 33415, 9243, 'Thanks teams lamp', '2025-03-15T19:28:21Z'::timestamptz),
('a505f935-dc3b-54d3-8bf6-64078aa05998'::uuid, NULL::uuid, 33415, 9367, 'Thank you laampad', '2025-03-15T19:38:16Z'::timestamptz),
('b9c9843d-9ac4-5c3f-83c2-f1f51c70ee15'::uuid, NULL::uuid, 33415, 9347, 'Thanks laambad', '2025-06-27T02:23:26Z'::timestamptz),
('8bd53e03-db62-529e-93eb-7bee21cc8e42'::uuid, NULL::uuid, 33416, 9333, 'Thanks Eng Mohamed', '2025-03-15T18:58:25Z'::timestamptz),
('5fed7f98-d718-59b2-8fda-751a0f6424c0'::uuid, NULL::uuid, 33418, 9332, 'Aadbaa ugu faraxsanahay', '2025-03-15T19:18:08Z'::timestamptz),
('4e37872f-783b-5d48-b376-5b51d5cd9f06'::uuid, NULL::uuid, 33418, 9360, 'Well done', '2025-03-16T08:47:35Z'::timestamptz),
('4537837f-5988-57d8-b7b6-88ea84e8696c'::uuid, NULL::uuid, 33420, 9298, 'Ustaad stationary time series iyo non-stationary tusaale maxa noqon karo', '2025-04-01T14:57:54Z'::timestamptz),
('ca8ee5de-16b1-51af-89c1-45ff6439b973'::uuid, NULL::uuid, 34243, 9655, 'Waa mahadsantahay ustd', '2025-05-01T11:02:50Z'::timestamptz),
('55d0fd7d-b033-56b0-a425-cf7c81c0d82c'::uuid, NULL::uuid, 34249, 9516, 'This course is absolutely amazing and I enjoyed it. 
Everything was nice and the lessons were very clear and understandable.
The system is easy and everyone can use it', '2025-05-08T12:30:19Z'::timestamptz),
('406e2d0e-c4a1-5ea2-900d-93cc01a26f84'::uuid, NULL::uuid, 34262, 9516, 'www very guud', '2025-05-08T12:12:45Z'::timestamptz),
('22561f62-79f3-5b2a-89c7-4eb04f6d9718'::uuid, NULL::uuid, 34263, 9516, 'i like it', '2025-05-08T12:13:16Z'::timestamptz),
('2167e7e4-4d5a-5c80-b06a-f6ccbeaf746f'::uuid, NULL::uuid, 34324, 8509, 'I''VE GOT THE COURSE,THANKS', '2025-05-03T14:13:09Z'::timestamptz),
('921dc224-b65d-554a-af77-6c3a44625e6a'::uuid, NULL::uuid, 34324, 9746, 'wxan applygareyey labo course wan bixiyey lacgtoda mnta', '2025-05-26T10:40:57Z'::timestamptz),
('16fc75ae-89c7-55c1-9d28-d987afac7c33'::uuid, NULL::uuid, 34545, 10231, 'Thanks', '2025-07-16T06:33:30Z'::timestamptz),
('1bec2163-66dc-539a-8fe1-d2a4ac98cddc'::uuid, NULL::uuid, 34547, 10231, 'thanks teacher', '2025-07-21T06:52:19Z'::timestamptz),
('8780558a-9739-5864-ac52-cbf2df74b38b'::uuid, NULL::uuid, 34552, 9537, 'Name iyo lebelka waa maxay faraqa u dhexeeya marka la qorayo sidoo kale maxaad uga jeeda inder score', '2025-04-19T15:05:48Z'::timestamptz),
('068ecc1b-5e25-5a91-afbe-bca3dcdf25d3'::uuid, NULL::uuid, 34579, 4911, 'I am excited to be part of the KoboToolbox course at Laambad Institute! I am looking forward to gaining valuable skills in data collection and analysis.', '2025-05-08T10:11:15Z'::timestamptz),
('b761fc77-cca4-5a51-8562-c1fdc402469a'::uuid, NULL::uuid, 34579, 4911, 'I am excited to be part of the KoboToolbox course at Laambad Institute! I am looking forward to gaining valuable skills in data collection and analysis.', '2025-05-08T10:11:36Z'::timestamptz),
('5135edc1-cbfd-5d09-b1fa-23a30266144e'::uuid, NULL::uuid, 34580, 9772, 'yes', '2025-05-31T09:09:25Z'::timestamptz),
('be98aaba-f808-595c-b060-19713ffa9664'::uuid, NULL::uuid, 34580, 9772, 'it ok', '2025-05-31T09:09:40Z'::timestamptz),
('f17b8ddc-f8a0-5220-91aa-c8e140ae8f44'::uuid, NULL::uuid, 34580, 7205, 'Thanks', '2025-10-08T08:39:12Z'::timestamptz),
('0f45df17-75cb-52d6-867f-a34773b824e1'::uuid, NULL::uuid, 35373, 11019, 'Good weeyaan lkn qoraalkii 
Slides ka xagee laga helaa', '2025-10-01T17:34:39Z'::timestamptz),
('b08790ff-0bd3-5675-945f-e566d7ee53c3'::uuid, NULL::uuid, 35374, 9815, 'Thank you can I go next', '2025-06-09T15:04:49Z'::timestamptz),
('4366b5f2-cf45-5f51-913d-5d99869f385e'::uuid, NULL::uuid, 35376, 4202, 'Good lesson', '2025-07-08T18:14:40Z'::timestamptz),
('8ebbda94-1523-58d1-b374-bc11c3f0efa7'::uuid, NULL::uuid, 35376, 4920, 'it was amazing  lessons', '2025-07-14T03:33:43Z'::timestamptz),
('08ceda2b-e765-5ef0-ab6d-3607de9f632c'::uuid, NULL::uuid, 35376, 10385, 'Good lesson', '2025-08-11T11:42:29Z'::timestamptz),
('a7ddf9f3-4802-53d3-bd81-4b72b0abbd94'::uuid, NULL::uuid, 35376, 10302, 'mashllh runti sharaxaada casharkaan iyo kuwa kale Aan so dhaafay wan ku raaxeystay', '2025-08-11T14:27:45Z'::timestamptz),
('c35870f2-70f6-5e93-8e47-face6cfc098e'::uuid, NULL::uuid, 35376, 8891, 'mansha alah ustadka alaha barakeeyo runti wuxu nogu saraxay cashirka sidi ugu habonayd', '2025-09-08T18:23:25Z'::timestamptz),
('f1542a03-766c-5d47-9418-8e6b1bfa49b3'::uuid, NULL::uuid, 35376, 11019, 'Ok', '2025-10-02T20:41:13Z'::timestamptz),
('35142b82-fe8d-551c-911d-d6018998750d'::uuid, NULL::uuid, 35588, 9947, 'M.a', '2025-06-26T18:45:03Z'::timestamptz),
('ae94475a-f8a2-5391-8f3b-8db72a98c519'::uuid, NULL::uuid, 35588, 9946, 'OM: is the process of planning organising and controlling', '2025-06-27T12:27:24Z'::timestamptz),
('042e9255-22f0-54e8-ba4a-73ba6e1bd730'::uuid, 'ae94475a-f8a2-5391-8f3b-8db72a98c519'::uuid, 35588, 10227, 'Mahadsanid ustaad sida wanaagsan aad noogu sharaxday', '2025-09-30T19:32:32Z'::timestamptz),
('8b5cbf10-9b95-5b39-9ec3-e88a8bc26f13'::uuid, NULL::uuid, 35589, 9937, 'Ustaad waad mahad santahay wax badan ayaa dadka u qabatay', '2025-06-26T18:58:49Z'::timestamptz),
('96b91b5a-2f02-5cef-8d15-bc3d8c320763'::uuid, NULL::uuid, 35589, 10762, 'Mahadsanid ustaad', '2026-01-01T13:54:32Z'::timestamptz),
('93316807-c793-5b4f-aade-ae255a8eae4f'::uuid, NULL::uuid, 35590, 9946, 'Thank you', '2025-06-27T12:47:00Z'::timestamptz),
('898e4582-5709-5ccc-822d-18a8354c9bbb'::uuid, NULL::uuid, 35619, 9952, 'Nice', '2026-01-09T15:52:07Z'::timestamptz),
('5968f8a8-c664-5db7-88d0-1db88e703112'::uuid, NULL::uuid, 36123, 9945, 'Alxamdulilaah ugu horeyn Allah swt mahad iska leh.
Marka labadna Waxaan si weyn ugu mahadcelinayaa Laambad E-Learning Platform iyo Macadka Banaadir Research and Consultancy fursadda qiimaha badan ee ay na siiyeen annagoo ka mid ah 100 arday oo si bilaash ah (free) u bartay koorsada Office Management and Secretarial Skills. Koorsadani waxay noo ahayd mid faa’iido weyn leh oo kor u qaadday aqoonteenna iyo xirfadaheenna.
Mar kale, waxaan idinka mahadcelinayaa dadaalka, waqtiga, iyo tageerada aad siisaan ardayda. Waxaan idin rajeynayaa horumar iyo guul waarta.', '2026-01-06T15:23:20Z'::timestamptz),
('45d7b439-ec35-5698-888f-ea307de39b5c'::uuid, NULL::uuid, 36147, 7335, 'Waxaan rajeynayaa kadib qaadasha koorsadaan iney iisahasho suuqa shaqada iyo iney noqoto xirfad aan kororsadey.
Mahsanidiin.', '2025-06-04T09:32:51Z'::timestamptz),
('41a749fa-27eb-5bf6-bdd0-983132b894e2'::uuid, NULL::uuid, 36147, 9849, 'Waxaan rajaynayaa in aan wax badan ka barto', '2025-06-06T19:17:02Z'::timestamptz),
('c56f6f0f-e7b3-5094-951f-7ea84843705c'::uuid, NULL::uuid, 36147, 7027, 'Waxa aan rajaynaaya in ay faaiido ii noqon doonto', '2025-06-26T18:17:05Z'::timestamptz),
('7c999c92-579e-508c-9b89-69902f6bc2b6'::uuid, NULL::uuid, 36147, 9922, 'Mhdsanadiin fursada qiimaha badan aad nasiisiin waxaan kaloo idinka codsaneyna kobotoolbox isagana jaanisyadan oo kale inaa inoogu faaideysaan', '2025-06-26T18:26:30Z'::timestamptz),
('66d6f3d6-e9f1-5763-90b3-ab429c390535'::uuid, NULL::uuid, 36147, 9946, 'Mahadsanidiin', '2025-06-26T18:44:36Z'::timestamptz),
('939874b9-1626-5531-aaad-c502e5420d95'::uuid, '66d6f3d6-e9f1-5763-90b3-ab429c390535'::uuid, 36147, 9951, 'Aad baa u mahadsantihiin bahda  laambad
Aa baan ugu baahnaa koorsadaan
Markale mahadsanidin
Hambalyo 🇸🇴', '2025-06-26T18:50:14Z'::timestamptz),
('1b5ff808-8009-5d44-ba12-9d89636bf4f5'::uuid, NULL::uuid, 36147, 9823, 'Mahadsanid team laambad', '2025-06-26T18:52:11Z'::timestamptz),
('629e1f80-bdd8-51ae-bcf1-4aeaf0822a20'::uuid, NULL::uuid, 36147, 9960, 'Mahadsanidiin Laambad', '2025-06-26T19:06:52Z'::timestamptz),
('6ea072ed-e037-5836-b65c-87d3c3629a3b'::uuid, NULL::uuid, 36147, 9968, 'Aad baa umahadsantihiin laabad', '2025-06-26T19:22:35Z'::timestamptz),
('44a08e64-49aa-5e56-95e8-ddc1faacf4bb'::uuid, NULL::uuid, 36147, 9970, 'Mahadsanidiin Laambad E-learning platform.', '2025-06-26T19:24:00Z'::timestamptz),
('66b844c3-c1b3-5771-ab23-2ca10784e13b'::uuid, NULL::uuid, 36147, 9965, 'Thank you', '2025-06-26T19:38:36Z'::timestamptz),
('af481610-d225-52e3-837b-1047dfbc0952'::uuid, NULL::uuid, 36147, 9980, 'Thanks alot', '2025-06-26T19:43:03Z'::timestamptz),
('87b694cf-d61f-5dc0-96a0-ee67e0986d43'::uuid, NULL::uuid, 36147, 5321, 'Thank you a lot', '2025-06-26T19:52:43Z'::timestamptz),
('2124c5fd-dd83-55ab-bea6-45f362541105'::uuid, NULL::uuid, 36147, 9981, 'Waxaa diyaar u ahay in aaan yeeshto skill officr managment', '2025-06-26T19:54:22Z'::timestamptz),
('310d56e4-6df1-5822-8c0c-6256e6ad73ee'::uuid, NULL::uuid, 36147, 9994, 'Thanks alot', '2025-06-26T20:05:28Z'::timestamptz),
('b37bb12a-f604-59ed-97f7-97cb765d24e3'::uuid, NULL::uuid, 36147, 9999, 'Magaceygu Waa Mohamed oo Jooga Hargeisa. Waan ku faraxsanahey inan ka faaideystay fursadan. Aad baad u Mahadsantihiin Laambad E-learning Platform🙏', '2025-06-26T20:16:23Z'::timestamptz),
('46b4fd1f-28ab-57d4-92d7-b10efd39cc70'::uuid, NULL::uuid, 36147, 9989, 'Waxaan aad u danaynayah in an  ka faa idaysto  fursadan dahabiga ah mhdsntihin   laambad  e learng  platform', '2025-06-26T20:24:41Z'::timestamptz),
('644ac373-b364-5460-9416-b53c6f790aca'::uuid, NULL::uuid, 36147, 9949, 'Ahmed', '2025-06-26T22:52:59Z'::timestamptz),
('458558cd-f64f-5607-8cec-240199450d9b'::uuid, NULL::uuid, 36147, 9935, 'Aad iyo aad ayaan ayaan idinka mahad celinaa coureskan qiimaha badan oo aad jaanus inoo siiseen', '2025-06-27T08:16:39Z'::timestamptz),
('6adabcf7-7a4f-5de6-b447-26ca54ab2922'::uuid, NULL::uuid, 36147, 9996, 'Mahadsanidiin team laambad', '2025-06-27T10:59:26Z'::timestamptz),
('d31d4a57-6298-5cc6-b29a-a04cc91d0407'::uuid, NULL::uuid, 36147, 9946, 'Thanks', '2025-06-27T11:28:57Z'::timestamptz),
('9d310da3-5814-519d-aeda-ab1081e55022'::uuid, NULL::uuid, 36147, 9927, 'Thanks laambad', '2025-06-27T16:48:49Z'::timestamptz),
('8c1af84e-3732-5665-b6fc-bdf415dbdf87'::uuid, NULL::uuid, 36147, 9973, 'Thanks', '2025-06-28T15:52:50Z'::timestamptz),
('f8185c72-73d9-5b1a-9288-ab28268fa2e6'::uuid, NULL::uuid, 36147, 9962, 'Thanks', '2025-07-01T04:23:13Z'::timestamptz),
('8b413e3b-7bb3-50c4-957a-8ee0c71b8af9'::uuid, NULL::uuid, 36147, 6543, 'Thanks laambad', '2025-07-03T10:53:08Z'::timestamptz),
('fe7f688e-5d81-53b7-94cc-eb8944cd0254'::uuid, NULL::uuid, 36147, 6543, 'Thanks laambad', '2025-07-05T07:43:03Z'::timestamptz),
('79e4de76-1a24-5b85-a0fa-b7abee55a4a1'::uuid, NULL::uuid, 36147, 10227, 'Mahadsanid ustaad waa kula socdaa', '2025-07-12T18:33:03Z'::timestamptz),
('5d45ff13-4c28-51f5-ba1e-283995afa5a0'::uuid, NULL::uuid, 36147, 9995, 'Mahadasanid ustaad sida aad noogu sharaxday', '2025-07-17T16:19:39Z'::timestamptz),
('ddc1c581-25c2-5ee4-87e8-9d082991666b'::uuid, NULL::uuid, 36147, 4920, 'Thanks ustaad', '2025-08-25T07:13:49Z'::timestamptz),
('eeaa2728-82d9-5033-b0d8-8ee795619557'::uuid, NULL::uuid, 36147, 9968, 'Great', '2025-10-06T17:02:43Z'::timestamptz),
('93510dca-8448-5c72-933e-8f0ff7147622'::uuid, NULL::uuid, 36147, 12791, 'thnks', '2026-10-17T16:12:31Z'::timestamptz),
('3cc0af1f-3294-591f-a5cc-6846b78178c8'::uuid, NULL::uuid, 36148, 5245, 'Thanks you', '2025-06-26T18:50:34Z'::timestamptz),
('d08e6a2b-177a-55d7-8e49-bee5dda00214'::uuid, NULL::uuid, 36427, 9815, 'Thank you', '2025-06-04T13:55:29Z'::timestamptz),
('f1683fb5-b718-59ac-a381-e67cb49415cc'::uuid, 'd08e6a2b-177a-55d7-8e49-bee5dda00214'::uuid, 36427, 10385, 'very good', '2026-01-24T10:16:04Z'::timestamptz),
('6ce47283-f141-51d1-846f-32f59d84b846'::uuid, NULL::uuid, 37530, 11945, 'Good lecture', '2026-05-20T07:58:24Z'::timestamptz),
('9a0ec361-db22-5f65-8bf9-5399e0b8f6d9'::uuid, NULL::uuid, 37531, 11945, 'Nice lecture', '2026-05-20T08:25:54Z'::timestamptz),
('c9567848-b3a2-5b61-ad56-2f3c93932ac8'::uuid, NULL::uuid, 37532, 11945, 'Wow nice', '2026-05-29T14:10:14Z'::timestamptz),
('10a8bf3f-9cb8-55d5-bd72-d8e5e14a2a19'::uuid, NULL::uuid, 37533, 11945, 'Best methods', '2026-05-29T14:15:24Z'::timestamptz),
('336d464e-ccde-534c-8149-c4f2c8156325'::uuid, NULL::uuid, 37535, 11945, 'Important', '2026-05-20T09:24:14Z'::timestamptz),
('eca25764-446a-5524-ab35-2d0e4d0ff0a5'::uuid, NULL::uuid, 37537, 11945, 'Pmp part', '2026-05-20T14:34:17Z'::timestamptz),
('909f556b-e125-5391-a1e1-08c70eca5d6c'::uuid, NULL::uuid, 37538, 11945, 'Pmp part', '2026-05-20T14:38:55Z'::timestamptz),
('70fca3af-0779-5304-8b5d-6afc6c828bc2'::uuid, NULL::uuid, 37539, 11945, 'Best lesson', '2026-05-20T14:47:03Z'::timestamptz),
('e3944795-90d2-56e2-a664-91a80ae10687'::uuid, NULL::uuid, 37540, 11945, 'Amazing lecture', '2026-05-20T14:57:05Z'::timestamptz),
('6ced2d18-0574-5007-a97c-36843c38ee69'::uuid, NULL::uuid, 37541, 11945, 'Important', '2026-05-20T15:02:24Z'::timestamptz),
('220cb0cd-8f2f-5435-b4d0-476b2ca31863'::uuid, NULL::uuid, 37543, 11945, 'Important section', '2026-05-20T15:55:44Z'::timestamptz),
('93806cab-9121-5474-b266-4799343bcf24'::uuid, NULL::uuid, 37544, 11945, 'Lead- ahead schedule
Lag- behind schedule', '2026-05-20T16:19:35Z'::timestamptz),
('244db2bc-cd20-52b9-be9b-22100c4be3f3'::uuid, NULL::uuid, 37545, 11945, 'Excellence lesson', '2026-05-20T16:38:29Z'::timestamptz),
('8753e409-8617-5edd-bb0f-fb5ab57dea37'::uuid, NULL::uuid, 37547, 11945, 'Base lesson', '2026-05-20T17:11:52Z'::timestamptz),
('a05a44c7-3396-563a-a661-2923509bcd04'::uuid, NULL::uuid, 37548, 11945, 'Best lesson', '2026-05-20T17:17:55Z'::timestamptz),
('ad4f8146-c1bb-52d6-b132-233a8be31337'::uuid, NULL::uuid, 37549, 11945, 'Wow', '2026-05-20T17:24:04Z'::timestamptz),
('05f3d47a-3f8c-56a4-b326-5cb351adcbbc'::uuid, NULL::uuid, 37550, 11945, 'Good', '2026-05-20T18:17:26Z'::timestamptz),
('eca81d24-51fe-5a60-8f27-2b3a5b023036'::uuid, NULL::uuid, 37551, 11945, 'Nice', '2026-05-20T18:20:59Z'::timestamptz),
('eeb26baa-f618-55e1-ad7c-95ee43148cc7'::uuid, NULL::uuid, 37552, 11945, 'Good section', '2026-05-20T18:23:18Z'::timestamptz),
('ad67bf90-f9bb-53f0-9b56-d6c931f5219f'::uuid, NULL::uuid, 37554, 11945, 'Best lesson', '2026-05-20T18:56:20Z'::timestamptz),
('2782b525-4eac-56d8-aa16-ae354422d955'::uuid, NULL::uuid, 37555, 11945, 'Wow nice', '2026-05-20T19:03:40Z'::timestamptz),
('cacb9d2a-2765-5a38-bd25-6b60b8ad9850'::uuid, NULL::uuid, 37558, 11945, 'Best lesson', '2026-05-21T03:13:43Z'::timestamptz),
('b4db4571-6651-5734-8879-fe12c0b86687'::uuid, NULL::uuid, 37560, 11945, 'Amazing', '2026-05-21T03:56:25Z'::timestamptz),
('287aae32-4f52-5c63-b934-028f67e1d5c6'::uuid, NULL::uuid, 37565, 11945, 'Wow best', '2026-06-03T09:28:13Z'::timestamptz),
('ee68f8ff-847c-5fb8-8184-92acf00fe3d2'::uuid, NULL::uuid, 37566, 11945, 'Best lecture', '2026-06-03T14:58:21Z'::timestamptz),
('0fbe3da4-e0ae-5f47-9b5a-f9f1d77c269b'::uuid, NULL::uuid, 37567, 10390, 'Asc wll miyaad iisoo diri kartaa ppt cashirka', '2026-01-12T15:10:18Z'::timestamptz),
('136e4dfe-7972-5777-8ffe-1fa526d88a41'::uuid, NULL::uuid, 37567, 11945, 'Wow bes lecrure', '2026-06-03T15:06:02Z'::timestamptz),
('1d30440a-04d1-5e28-8320-84a830c63910'::uuid, NULL::uuid, 37568, 11945, 'Wow best', '2026-06-03T15:08:59Z'::timestamptz),
('22705663-213c-5cd0-a18b-6018584ae3d5'::uuid, NULL::uuid, 37568, 11945, '2000x0.05= $100+2000= $2100', '2026-06-03T16:01:02Z'::timestamptz),
('f764c00b-3a02-551f-8043-6aa026e02ab9'::uuid, NULL::uuid, 37570, 11945, 'Best lecture', '2026-06-03T18:58:49Z'::timestamptz),
('fde22b12-f14c-557e-860a-5e3e26ea6f7e'::uuid, NULL::uuid, 37571, 11945, 'Good lecture', '2026-06-03T19:03:55Z'::timestamptz),
('3bdb9ef7-8132-5d45-84f5-6d98dc8c8056'::uuid, NULL::uuid, 37573, 11945, 'Besf lecrure', '2026-06-04T07:21:05Z'::timestamptz),
('f6863a6d-5f2b-5cc0-a13a-b5686981e4ee'::uuid, NULL::uuid, 37575, 11945, 'Wow very nice', '2026-06-04T08:02:04Z'::timestamptz),
('dbb578f5-c4be-545d-bee0-dd4e40ffc64c'::uuid, NULL::uuid, 37577, 11945, 'Best lecrure', '2026-06-05T02:44:36Z'::timestamptz),
('d616c141-6428-5125-b1ea-7f4023d3dbc1'::uuid, NULL::uuid, 37578, 11945, 'Wow nice', '2026-06-05T02:47:55Z'::timestamptz),
('7568050c-fcea-58ea-9899-9f3882b08992'::uuid, NULL::uuid, 37586, 11945, 'Wow best section', '2026-06-05T02:51:04Z'::timestamptz),
('75ddca14-fd6c-5a17-8082-1fa470f0d873'::uuid, NULL::uuid, 37588, 11945, 'Compactor, vibrator', '2026-06-05T14:38:56Z'::timestamptz),
('5f7bd241-50a0-5401-8254-e48e244dca54'::uuid, NULL::uuid, 37589, 11945, 'Best lecture ever', '2026-06-05T14:50:24Z'::timestamptz),
('4339ec87-32f1-57cd-84ce-5aca8f3da75f'::uuid, NULL::uuid, 37592, 11945, 'Wow best lecture', '2026-06-05T15:58:12Z'::timestamptz),
('b1db5070-4058-5f84-9b78-8e7ec2b9cfc1'::uuid, NULL::uuid, 37593, 11945, 'Wow amazing lecrure', '2026-06-05T16:18:27Z'::timestamptz),
('0e257b28-2370-5844-9751-feac16dea41e'::uuid, NULL::uuid, 37594, 11945, 'Best lecture', '2026-06-05T16:29:34Z'::timestamptz),
('2748e64a-0fe1-53b8-bdfc-308fc2713a90'::uuid, NULL::uuid, 37595, 11945, 'Best one', '2026-06-05T16:37:25Z'::timestamptz),
('07b87ba5-349f-5611-9865-a38c1906f986'::uuid, NULL::uuid, 37596, 11945, 'Best section', '2026-06-06T02:36:49Z'::timestamptz),
('3a5ba837-b2d9-597a-bb44-41125e5ba11c'::uuid, NULL::uuid, 37598, 11945, 'Wow amazing', '2026-06-06T02:49:22Z'::timestamptz),
('5d085658-9d05-5657-825d-6c8adcbf0134'::uuid, NULL::uuid, 37599, 11945, 'Amazing', '2026-06-06T02:58:55Z'::timestamptz),
('9561cc0d-1532-555d-987b-a4c9799003da'::uuid, NULL::uuid, 38265, 11945, 'Wow very nice', '2026-05-21T08:22:37Z'::timestamptz),
('89b287cb-15ea-5f0e-836a-b5f8a33140cd'::uuid, NULL::uuid, 38270, 11945, 'Wow amazing project scope', '2026-05-22T14:00:05Z'::timestamptz),
('23fb5694-9df2-5ba3-ae44-3bd7b55d96b7'::uuid, NULL::uuid, 38274, 11945, 'Good lesson', '2026-05-22T14:38:46Z'::timestamptz),
('fb6119d4-69ad-5111-9982-e8b033e8a451'::uuid, NULL::uuid, 38287, 11945, 'Good lecture', '2026-05-23T16:34:23Z'::timestamptz),
('c756f33d-c79c-5dcd-b305-20ea9c81851f'::uuid, NULL::uuid, 38382, 11945, 'Golden course', '2026-06-03T09:24:25Z'::timestamptz),
('2fb8e4cc-6e39-59bc-8718-6591632f8af7'::uuid, NULL::uuid, 38386, 10358, 'Waa fahmay', '2025-10-06T05:20:07Z'::timestamptz),
('9227f62c-cbaf-5331-b817-ebb390a6bd7e'::uuid, NULL::uuid, 38386, 11945, 'Very important lecture', '2026-05-20T07:51:34Z'::timestamptz),
('c2160308-861f-5ddc-a4bd-68a0b5c3486c'::uuid, NULL::uuid, 38390, 11945, 'Best site courses', '2026-06-01T13:06:39Z'::timestamptz),
('0413c5a2-3922-51fe-9fba-c6dcc11f0f8d'::uuid, NULL::uuid, 38393, 11945, 'Best course ever', '2026-06-01T13:11:34Z'::timestamptz),
('b869b6a5-a39f-5746-a5b4-71cf6eb7c689'::uuid, NULL::uuid, 38396, 11945, 'Wow amazing lecture', '2026-05-16T07:01:59Z'::timestamptz),
('16f839a4-54a6-5ccf-9f6c-7c1e0463079d'::uuid, NULL::uuid, 38851, 6666, 'ustaad waad mahadsantahay lkn 2 cilad ayaa jidha oo ah  dhinaca fasiraada iyo Copy iyo past from chat GPT ah Marka xigashada ilo saxa ardayda ka sii waadna mahadsantahay.', '2026-01-25T04:37:22Z'::timestamptz),
('2cd09cf4-1f43-58de-a38d-31a0676bf4c1'::uuid, NULL::uuid, 39293, 9815, 'good', '2026-01-03T16:25:38Z'::timestamptz),
('d8e9fe49-7497-553a-94ed-0b0b9ad8c713'::uuid, NULL::uuid, 39310, 11501, 'ustkan masha allah aadbaan wax uga fahmey waa macallin dhab ah', '2026-02-09T17:25:30Z'::timestamptz),
('e985b3fa-201c-5e90-92b5-29b45a7aa298'::uuid, NULL::uuid, 39316, 11252, 'USTAAD WAAN KU SALAAMEY
IN AAD FICANTAHEY BAAN RAJEYNAYAA 
COURSKAANA AAN AYAAN UGU QANACSANAHAEY
LKN CASHARKAAN MESHA UDANBEYSA OO AH
DURING THE  INTERVIEW
WAXAAD MOODA IN AADAN KA BOODEY.
 MAHADSANID', '2025-12-16T15:43:06Z'::timestamptz),
('fca1516a-5021-5bdd-be34-52e43513b329'::uuid, NULL::uuid, 39719, 11058, 'Yuu', '2025-10-11T08:15:13Z'::timestamptz),
('045a69dc-d56b-5d37-acb3-c87d0c28d46b'::uuid, NULL::uuid, 39719, 11183, 'Hello', '2025-10-15T14:08:29Z'::timestamptz),
('69141aa8-fe95-51e4-8573-3a45c0b4d91d'::uuid, 'fca1516a-5021-5bdd-be34-52e43513b329'::uuid, 39719, 11183, 'Yes', '2025-10-15T14:08:51Z'::timestamptz),
('8fe0b557-1969-562f-b0e2-6f9aa119cff0'::uuid, NULL::uuid, 39719, 12309, 'Very good', '2026-07-16T17:54:51Z'::timestamptz),
('dcaeb8a0-3987-5984-b676-57813f464fb6'::uuid, NULL::uuid, 39719, 12414, '9-8-2026', '2026-08-09T15:09:25Z'::timestamptz),
('3a4e52f2-7317-5b7d-b43d-35dd01e10588'::uuid, NULL::uuid, 39720, 12414, 'DATA ENTRING 
ALT+O+O TO ENTER DATA DIRECTLY', '2026-08-10T07:34:46Z'::timestamptz),
('58e44b47-e04e-5d74-a3c6-60ae83c69068'::uuid, NULL::uuid, 39721, 12135, 'Nice thank you', '2026-07-12T06:05:30Z'::timestamptz),
('b66d780e-8daa-5e1e-9f07-ddd20305712a'::uuid, NULL::uuid, 39721, 12414, '10-8-2026', '2026-08-10T09:29:42Z'::timestamptz),
('a27d6f4a-dc4f-54ac-99c8-4140632c77f5'::uuid, NULL::uuid, 39723, 11183, 'thanks', '2025-10-16T05:58:13Z'::timestamptz),
('485b4974-9ab8-572a-a66e-267a4049c746'::uuid, NULL::uuid, 39724, 6600, 'Error ka jira ayaa ah inta calameysay ustaad ama Highlighted ka ah', '2026-01-19T03:17:08Z'::timestamptz),
('16c2b1e6-86b9-5cff-a7b1-cba0ec14e611'::uuid, NULL::uuid, 39726, 12816, 'Asc maclin qaabka aad table format uga dhigtay maadan sheegin oo afka kama sheegin ama shaashada kuma soo muujin xoogaa taasi dadka qaar wareer ayay gelin kartaa qaasatan qofka bilowga ah.
Table format si aad ugu dhigto dooro Control+T', '2026-10-22T06:30:16Z'::timestamptz),
('a209619a-39d2-562d-84c2-9aeb02755fad'::uuid, NULL::uuid, 39731, 12037, 'Asc ustaad', '2026-10-20T07:48:40Z'::timestamptz),
('885c752a-7596-54b6-8ddd-30274dd56cb1'::uuid, NULL::uuid, 39737, 12816, 'Sparkline sow looma isticmaali jirin numerical data ustaad', '2026-10-26T12:02:39Z'::timestamptz),
('f73e114d-4f92-55d7-9bae-03bf938b4531'::uuid, NULL::uuid, 39747, 11083, 'ok', '2025-10-20T05:46:04Z'::timestamptz),
('41fc7f32-6525-5751-9bc5-8563a085f8f8'::uuid, NULL::uuid, 39747, 12414, '10-8-2026', '2026-08-10T07:24:02Z'::timestamptz),
('4475cb7d-6506-58d5-b213-521f1e7216b4'::uuid, NULL::uuid, 41516, 9491, 'Ustaadi shukran cashirku qaab cajibah buu ardayga fahankiisa kor uugu qaaday laakin waxaan rabay Table practical-ka ah ma radyga abuurane mise meel uu kala soo dagaayo ayaa jirta', '2026-01-17T08:36:36Z'::timestamptz),
('b7229500-11ec-535d-8b9f-26bf3fcbe642'::uuid, NULL::uuid, 41555, 12406, 'Asc ustaad markan qaatay introduction ka waxaan lakulmay / fahmiwayay Course file midka ay kuqoran tahay oo ay kujiraan dhor documents waxaan rabaa inaad ifahamsiiso si''aan coursada horay ugu sii ambaqaado Mhdsanid .', '2026-08-09T19:55:32Z'::timestamptz),
('9a62df4a-9f69-5966-b0b9-addcdbadf93d'::uuid, NULL::uuid, 41555, 12454, 'asc ustaad course files kaan baan fahmi waayey maxaa laga wadaa cashirka inaan sii wato buu iga hortaaganyhy e', '2026-08-18T09:25:58Z'::timestamptz),
('28b254fb-9c72-50f5-afa3-d831c13be962'::uuid, NULL::uuid, 41555, 12421, 'ustaad waxaa fahmi la ahay course files', '2026-08-23T05:06:32Z'::timestamptz),
('f46cbca7-b5e1-55a7-900e-d67657bf6bd6'::uuid, NULL::uuid, 41814, 11064, 'Course ppt xagee kala degaa', '2026-05-24T12:41:21Z'::timestamptz),
('7c5de06d-62ad-58f8-a8f9-81889f37a5e1'::uuid, NULL::uuid, 41820, 7051, 'Project Title: Community WASH Improvement Project:
. Activities: Conduct WASH awareness training, build 10 clean water points, distribute hygiene kits, monitor project progress.
. Output: 10 water points constructed ; 500 households trained and received hygiene kits.
. Outcome: Increased use of safe water and improved hygiene Practices.
. Purpose: To improve access to clean water and sanitation in the community.
. Goal: To reduce diarrheal diseases and improve community health.
Yes, They are logically connected because the project activities produce outputs, The outputs lead to outcomes, The outcomes achieve the project purpose, And the purpose contributes to the overall goal.
Activities-Outputs-Outcomes-Purpose-Goal.', '2026-07-20T07:18:15Z'::timestamptz),
('6a26759c-8e75-5bdf-a221-228198fab8ec'::uuid, NULL::uuid, 41823, 11500, 'Ustaad screen ka aad looma arko', '2026-01-10T17:18:03Z'::timestamptz),
('9b043f26-d021-596a-9e80-308039a8ab8c'::uuid, NULL::uuid, 43385, 6600, 'b → e ─┐
               ↗         │
Start → a                ├→ i → Finish
               ↘         │
                 c → d ─┐
                       │
                 c → g ─┼→ h ─┘
                       │
                       └→ f', '2026-02-06T01:49:44Z'::timestamptz),
('0a8b0d4f-ddff-5e63-bcf3-dcb40656bac8'::uuid, NULL::uuid, 43385, 6600, '3. All Possible Paths &amp; Critical Path
🔹 Path 1:
a – b – e – i
= 4 + 6 + 4 + 2 = 16

🔹 Path 2:
a – b – f – h – i
= 4 + 6 + 5 + 4 + 2 = 21

🔹 Path 3:
a – c – d – f – h – i
= 4 + 4 + 2 + 5 + 4 + 2 = 21

🔹 Path 4:
a – c – g – h – i
= 4 + 4 + 3 + 4 + 2 = 17', '2026-02-06T01:54:55Z'::timestamptz),
('a3b27bca-d185-54ac-ab3b-3ee968f093c9'::uuid, NULL::uuid, 43385, 6600, 'Critical Path
✅ Longest duration = 21

✅ Critical Paths are:

a – b – f – h – i

a – c – d – f – h – i', '2026-02-06T01:56:01Z'::timestamptz),
('654c3bc7-3430-5082-9fa0-09b8a50559a3'::uuid, NULL::uuid, 44814, 9265, 'kan lesson maaahan waa sheeko', '2026-07-08T19:32:05Z'::timestamptz),
('43df4393-530e-5c9c-8e95-16453148f10d'::uuid, NULL::uuid, 45007, 11839, 'Cashirka 2aad iima furmaayo wll midka 1aad waan dhameystay', '2026-03-31T12:21:33Z'::timestamptz),
('eb11836c-47eb-59a8-a9e8-b118e3c22500'::uuid, NULL::uuid, 46041, 12047, 'Sidee ku heli laraa Book?', '2026-05-26T19:10:50Z'::timestamptz),
('9af75102-3918-5d93-81a2-244ebe2f3b47'::uuid, NULL::uuid, 46041, 12047, 'Booka qaabkee ku helaa', '2026-05-27T16:03:54Z'::timestamptz),
('65935337-f17e-50dc-b6a1-bd11f8b62654'::uuid, NULL::uuid, 46044, 12047, 'ustaadow casharkaan ma fahmin "waxaad la badalaayo sababta loo badalaayo masheegi kali waxaad leedahay meeshan sidaan yeel "', '2026-07-19T06:52:03Z'::timestamptz),
('f9bcd7ff-61c4-5967-9d6d-f929fba1e39a'::uuid, NULL::uuid, 46759, 12071, 'M.a ustaad mahfsanid runtii waa course faa.iida badan xambarasan allaha ku barakeyo cilmigaga', '2026-06-21T12:27:15Z'::timestamptz),
('8b44cc78-a53e-5f4c-8616-3b72557be86b'::uuid, NULL::uuid, 46760, 12343, 'Good', '2026-07-27T10:29:07Z'::timestamptz);

CREATE TEMP TABLE a38_notes (id uuid, wp_lesson bigint, wp_user bigint, body text, at timestamptz) ON COMMIT DROP;
INSERT INTO a38_notes VALUES
('7d77c777-5bc6-544a-94d8-8311813c880a'::uuid, 3484, 11863, 'waxa ku kobi karna hab la isku weydiyo sualo si habeysan o lamaray qab taxanaha o an lakala hormarsinkarin  sido kale loso aruriyo xog kadibna lo taxliliyo si ,lo xaliyo problem ama lo helo aqoon cusub', '2026-04-19T20:55:09Z'::timestamptz),
('b950b50d-25ee-5f2a-8306-df4aebcd7df8'::uuid, 3484, 4683, 'Investigation:dabagal
Interperating:natiijo
Inquiry:suaaal
Utilises:lamarinayo', '2026-08-24T17:39:00Z'::timestamptz),
('fcd55912-15b5-5395-a222-21da00a76a1a'::uuid, 3484, 6199, 'I''ll publish a paper insha allah', '2026-11-12T21:50:54Z'::timestamptz),
('585a09da-0f2c-5253-ad44-fb6ca6631cbb'::uuid, 3485, 11013, 'Waxaan ka fahmay sababaha igu qasbaya in aan cilmi baadhis sameeyo
1. In aan rabo xalaad fahmo
2.in aan rabo in aan shay wax ka ogaado tusaale ahaan waxa sababa
3.in aan isbedel sameeyo', '2025-12-12T21:05:24Z'::timestamptz),
('c8f5c666-8e86-53e9-87b7-3f7ee22344e9'::uuid, 3485, 11862, '--What are Factor contributing cause to do research. 
-- perception.
To make a change 
-- find out the theoretical questions.', '2026-04-11T15:57:48Z'::timestamptz),
('c923dd99-92b7-5b35-8d78-459ffe0dae27'::uuid, 3485, 11863, 'problemka maha wax ad loga fakiro ubahan o waxu yala harerahada kaliya sidi xalka logu helin laha waxyabaha an fikrado ka hesano ama an shaqadena ah ama an rabno isbdal an ka sameno iyo sido kale an rabno sharaxad fahfahsan an ka helno iyado la marayo hab cilmiyed aya ah sababaha an usameno cilmi baris', '2026-04-19T20:25:04Z'::timestamptz),
('57ed7e6f-e131-5cfc-a7c7-f390c20c5344'::uuid, 3485, 11863, 'simply heerka an ka tagna cilmi barista ka hor darasadan ano qimeyay shaqsiyan performancigega ka hor darasada kadib an ku ogaday ine wax badan iga dhimanyihin si problemkas xal ugu helana an darasadan ubilabay mana qonkarta wixi iga guxayay o an xalkeda radinayo si isbadal shaqsiyed an ugaro ano umaraya dadal jogta ah racayana tabah macalinka .', '2026-04-19T20:40:23Z'::timestamptz),
('170ec2df-01f8-5140-a4b0-b04bf69d9dd9'::uuid, 3485, 11863, 'fikrada wa in xal lo hela proplem jira o nagu hareresan ama naga guxayo ama isbdal lo gara iyadpo la maray hab cilmeyesan o lagu sharxo', '2026-04-19T20:43:05Z'::timestamptz),
('07f3235c-f403-5bcd-851c-1e103fcfe44b'::uuid, 3485, 11863, 'mahadsanid', '2026-04-19T20:44:12Z'::timestamptz),
('b0efc4cb-2de8-5e77-b94a-6368e7b75e69'::uuid, 3485, 4683, 'Perceive waxa adi kaa dhaadhacsan
Critically hab fikir dheer', '2026-08-24T17:30:28Z'::timestamptz),
('48c8f803-6d6d-5f25-8d84-e2e91b0bbbd1'::uuid, 3485, 12842, 'Cilmibaaris waa in problem meel kajira aad xal uraadiso', '2026-10-30T16:03:56Z'::timestamptz),
('838e8cb4-3a58-5db9-8805-078e508e97a8'::uuid, 3486, 11403, 'Refine = soo saarida', '2025-12-25T14:43:07Z'::timestamptz),
('2bbf16db-6ffb-5b41-ab34-16cf6d7a0832'::uuid, 3486, 11599, 'Characteristics of good research 
1. Orderly and systrmatic process(process ahaan sida uu ukala horeyso)
2.Based on current professional issues (Inuu kusaleesanado xadal tagan)
3. Begin with clearly defined 
 Purpose (Hadaf kaadu waa in uu cadado
4. Emphasize to develop, refine,expand professional knowledge (In aad hormariso ama bakaaro cilmi)
5.finding solution of a problem ( in xal loohelo dhimato tagan)
6.strive to collect first hand information ( dog cusub in eytahaye)
7.', '2026-01-24T18:15:38Z'::timestamptz),
('198b2ee3-e08e-5a94-a161-ba394b1843b8'::uuid, 3486, 11619, 'Thanks eng', '2026-02-09T19:17:52Z'::timestamptz),
('df1c18c8-2914-5db0-980b-1c929cc5c466'::uuid, 3486, 11863, 'marka kobno astamaha cilmi barista wanagsan wa ine ahata m id orderley ah ,xaladan tagan markasna ka turjunta o aysan noqon problem laso dhafay sida sameynta covid 19 e waxbarashada ku yelankarto sido kale wa in lo so aruriya qabka ama method ku habon lona record gareya misna la isticmala sampleka ku haboon noqotana cilmi barista wanagsan mid xal kenta ama hormarisa aqoonta o suragelisa aqoonta kaso baxday ama resltiga in la xigto o cilmi baris kale lo isticmala', '2026-04-19T21:33:18Z'::timestamptz),
('94719807-9ba5-513a-81f1-9776b6d45a4b'::uuid, 3487, 8722, 'Pure research problem ma xalineso lkn waa cilmi baris oo wax lasoo kordhinayo', '2026-01-19T16:30:46Z'::timestamptz),
('d7277d78-d48d-53c3-b78a-4f4ecdd4fc7b'::uuid, 3487, 11863, 'fahamka guud siyabo kala duwan aya lo kala qada waxana ka mid ah pure ama basic iyo applied marka lo eego application sido kale qebab kale aya lo kala qada sida descriptive ,exploratory,coreletional and explanatory according to objective sido kale quantitavie and qualitative according to mode of inquiry', '2026-04-19T22:04:08Z'::timestamptz),
('d1e35b6d-b2bc-5c54-9886-237320691f97'::uuid, 3487, 7285, 'home environment and students achievement is an example of correlational research', '2026-07-06T14:45:00Z'::timestamptz),
('548156cb-7230-59aa-87eb-fd26ac8bee8f'::uuid, 3489, 11519, 'Phase one: What to research
- Formulating problem
Phase two: Planning
-research design
-Data collection
- Selecting sample
- Research proposal
Phase three: Conducting research study
-Collecting data
-Displaying data
-Report writing', '2026-01-13T06:22:17Z'::timestamptz),
('5e2b4c29-a9ee-54a1-b67a-a465ad8bfea3'::uuid, 3489, 11542, '1: deciding what to research 
i:   formulating research problem : what do you want to find out .
2: plaining research study  
ii   conceptual research design : quantitative , qualitative & mixed 
phase 2: plaining research  study 
iii construct instruments : interview , questionnaire , observation 
iv   selecting sample :   random ( probability ) and non random ( non probability ) 
v   writing research proposal 
phase 3;   conducting research study 
vi  collecting date 
vii processing and displaying data 
viii  writing research report', '2026-01-13T19:18:06Z'::timestamptz),
('d7cae950-b96d-52c2-bf34-74d3dbd7c9eb'::uuid, 3489, 7285, 'topic-ga dig=faacashadiisa:
waa laga maarmaan 
mudan in labaadho
problem ku taaganyahay 
waaqici yahay
ay tahay in labaadho xaqna uleeyahay', '2026-07-07T13:46:56Z'::timestamptz),
('6e5c88f8-a0c8-53c3-85bc-a5d3138e8393'::uuid, 3489, 7285, 'chapter four: findings
data representation 
data analysis
data interpretation', '2026-07-07T13:49:22Z'::timestamptz),
('792fdb20-e39f-579b-85bf-a10c43b23641'::uuid, 3491, 11599, '1. In the theoretical frame work the existing theory is used but in conceptual frame work the research develops idea or concept 
2. In theoretical frame work testing of theory accurate but in conceptual develop of the idea occur.
3. Theoretical frame work widely is used because theories are available but conceptual some specific research problem are used', '2026-01-27T11:16:52Z'::timestamptz),
('9b1d323c-880c-516b-a39b-b0fd21aa4543'::uuid, 3491, 11863, 'an so kobno afartan midod aya noqon dono stepska literature review
searching literature
selecting review
theoretical framework and last conceptuall frame work o laga rabo inu samesto researcher kadib radintisa iyo aqrinti fikradihi hore lo qoray si u uso saro darasad ka duwan tii hore', '2026-04-19T23:08:41Z'::timestamptz),
('659e9267-3a10-5908-8897-2fb6e221ff1e'::uuid, 3491, 11897, 'Dib ugu cel celin i.a', '2026-04-28T07:59:00Z'::timestamptz),
('5bf28d32-bc73-5c9c-8585-eb8d96678bac'::uuid, 3492, 11530, 'Is idea meant to topic?', '2026-01-22T02:24:15Z'::timestamptz),
('b3034020-3807-59b3-9ae0-225d0ca773d9'::uuid, 3492, 11599, 'First and most important
.Quality and relevance of the research relies on it
. Key to formulating the idea of what needs to be investigated 
. Determines the methodology and design of the project :
_ Descriptive and qualitative
_correlational and quantitative 
.the clear the research question, the easier the next steps', '2026-01-27T11:27:46Z'::timestamptz),
('36af4035-089b-5670-8045-93597a7e2390'::uuid, 3492, 11863, 'Research formulation wa qeybta ugu horeso uguna muhimsan si formulation logu sameyo ciwanka waxa muhim ah wa inu ahado relavance  and clear', '2026-04-20T15:56:55Z'::timestamptz),
('6514fc78-32f0-5e7e-af03-8f99c7556da3'::uuid, 3493, 11708, 'What is the different between methodology and design of research', '2026-04-06T13:30:44Z'::timestamptz),
('f81ca22f-7008-5c87-acb3-0cb59541fade'::uuid, 3493, 11863, 'Hada rabto ina sameso cilmi baris wa muhim ina firiso afartan midod
People
Problems
Programs
Phenomena', '2026-04-20T16:02:41Z'::timestamptz),
('560a54be-3588-5dc4-9d1c-4c448a875b1a'::uuid, 3494, 3858, 'masha alaah cashir qurux badan sifiican baan ufahmay jazakalah', '2025-11-10T11:53:42Z'::timestamptz),
('c8d4b3b2-70a3-52a0-85bf-c149d5df81b6'::uuid, 3494, 11599, 'Magnitude ( baahsanaan)', '2026-01-27T11:54:58Z'::timestamptz),
('0d3aca6e-0f6d-5c06-b9ac-ee1988d75be4'::uuid, 3495, 11863, 'Perceived', '2026-04-27T04:23:31Z'::timestamptz),
('33a82670-ace5-58a2-be53-9ea365463344'::uuid, 3498, 11863, 'Perceived', '2026-04-27T04:27:55Z'::timestamptz),
('8b84ff0d-a10a-5f2a-bad6-d237c5d0c7e8'::uuid, 3499, 11530, 'Thanks', '2026-01-26T03:40:33Z'::timestamptz),
('7e2a4b5c-5319-5dae-9635-ea63a5754a5c'::uuid, 3499, 11599, 'Qualitative 
Nominal or classification 
Ordinal or ranking 
Quantativ 
Interval  scale
Ratio scale', '2026-01-27T19:07:27Z'::timestamptz),
('e652f896-20f5-5d1d-9b7a-60773656450e'::uuid, 3499, 11863, 'Perceived', '2026-04-27T04:28:23Z'::timestamptz),
('eb0926ce-5ab3-5634-9221-832abc2a6833'::uuid, 3500, 11542, 'hypotheses waa waxa researcher oo filaayo , ama oo saadaaklinaaayo ama qayaasaayo xariiirka ka dhaxeeyo labada variable independent iyo dependent in ay is saameynaayaan iyo inkale', '2026-01-17T18:52:22Z'::timestamptz),
('330a83aa-52c7-51e0-9b14-1728e5cdce6a'::uuid, 3500, 11542, 'hunch = Assumption', '2026-01-17T18:56:25Z'::timestamptz),
('318fd563-3561-5b8f-a783-c84363f5afa9'::uuid, 3500, 11542, 'research hypothesis = alternative hypothesis', '2026-01-17T19:01:44Z'::timestamptz),
('72648b50-5bd5-5c84-8257-3e42469aab68'::uuid, 3500, 11530, 'Thanks', '2026-01-26T03:48:22Z'::timestamptz),
('ab9439ea-1ed1-5e4f-b178-5e03cff18fbb'::uuid, 3500, 11863, 'Perceived', '2026-04-27T04:30:01Z'::timestamptz),
('68cc4e06-d736-5c92-a9be-b35d12cbc776'::uuid, 3502, 11863, 'Perceived', '2026-04-27T04:40:37Z'::timestamptz),
('3e9e05d4-747f-52f5-8fca-508a170d15ef'::uuid, 3503, 11542, 'methods used to collect Quantitative  data 
Questionnaires (closed-ended)

Structured Interviews: Structured interview waa wareysi nidaamsan oo leh su’aalo isku mid ah, laguna ururiyo xog tiro ah.

Experiments

Structured Observation

Secondary Data Source', '2026-01-22T11:20:02Z'::timestamptz),
('1b5b0cb3-ed0a-5296-9766-38c1cd044e94'::uuid, 3503, 11542, 'Qualitative  methods 
In-depth Interviews

Focus Group Discussions

Participant Observation

Case Studies

Document / Content Analysis', '2026-01-22T11:26:27Z'::timestamptz),
('1b048b1d-47e6-5d47-82b5-351ab00ae92f'::uuid, 3503, 11863, 'Perceived', '2026-04-27T04:51:49Z'::timestamptz),
('d6fbc624-c17f-5c27-aea3-1c9831a772da'::uuid, 3503, 11897, 'Dib u aqrin', '2026-05-01T13:16:46Z'::timestamptz),
('dbef9454-428a-55f3-a8df-3dc9efa6262e'::uuid, 3505, 10207, 'good ok', '2026-01-17T07:28:04Z'::timestamptz),
('9d74978e-2335-5f7d-a366-1fbaff53c01e'::uuid, 3505, 11542, 'types of data 
1)  primary data 
2) secondary  data', '2026-01-22T11:33:19Z'::timestamptz),
('6c826271-8476-54ae-b2c4-73603ee7d7b6'::uuid, 3505, 11863, 'Perceived', '2026-04-27T04:58:50Z'::timestamptz),
('c36f474f-3da6-58de-9df2-f3cfea38d7fc'::uuid, 3506, 11863, 'Perceived', '2026-04-27T05:09:56Z'::timestamptz),
('6f307dd3-881b-578e-9d52-8232b28d8ab5'::uuid, 3508, 11542, 'Advantages of Questionnaire
1: save
2: low cost 
Dis advanatage  of questionnaire 
1:  limited application 
2: low response rate', '2026-01-24T16:14:37Z'::timestamptz),
('80abdf70-78f8-5ec7-9b29-66e134a25609'::uuid, 3508, 11403, 'Lack of opportunity to clarify issue 
Maxaa ula jeedaa Ustaad', '2026-03-07T19:14:42Z'::timestamptz),
('4ff4c679-712b-5e0f-bf81-392f28ecb54e'::uuid, 3508, 11863, 'Perceived', '2026-04-27T06:48:38Z'::timestamptz),
('e4dbc7ec-776f-5b05-b8f5-724ab14c953b'::uuid, 3509, 11865, 'Interviews and Focused-group discussion methods are implemented when collecting data from secondary sources.

Sources 
1. Gov or Corp websites 
2. Earlier Research 
3. Personal Records 
4. Mass Media 

Possible Problems 
1. Validity and Reliability 
2. Personal Bias 
3. Availability 
4. Format', '2026-04-21T09:48:57Z'::timestamptz),
('31626f11-2763-54fa-8802-6a58299714db'::uuid, 3509, 11863, 'Perceived', '2026-04-27T07:05:45Z'::timestamptz),
('9f4bce74-7cae-5045-b4c9-37fdd4349aae'::uuid, 3510, 11542, 'validity 
waa awooda oo uleeyhay reseach instrument  inuu si saxan u cabiro waxa loo idmaday 
1: face validity   waa in marka hore la hubiyaa xariirka ka dhaxeeyo  instrument iyo objective
2: content validity waxa ay ka hadashaa  sax nashaha su''aalaha dadka laweydiinaayo  in ay saxanyihiin 75%', '2026-01-24T14:18:32Z'::timestamptz),
('5d154b3e-b1c2-592e-9b7f-f8a214b6ada2'::uuid, 3510, 11542, 'soo koobid validity 
1: in la hubiyo tuulka sax nashihiisa 
2  in lahubiyo  jawaabaha dadka saxnaashihiisa', '2026-01-24T14:31:56Z'::timestamptz),
('299ce7a9-5342-5724-a5da-684324ffc189'::uuid, 3510, 11403, 'l', '2026-04-07T12:55:48Z'::timestamptz),
('d7d930bb-90bf-50ef-b470-417623e61891'::uuid, 3510, 11863, 'Prrceived', '2026-04-27T07:11:23Z'::timestamptz),
('72375486-c236-52ce-bde8-d58f3eb3653c'::uuid, 3510, 11897, 'Dib u aqrin', '2026-05-01T14:35:20Z'::timestamptz),
('9245ef49-b0dd-57a7-aa35-6e69be780dbd'::uuid, 3510, 7285, 'CVI: content validity index waa inaanu ka hooseyn qiyaastii 75%', '2026-07-18T08:21:14Z'::timestamptz),
('bb56586c-7926-538b-959a-b10e34117a52'::uuid, 3511, 11542, 'releability waxaa uu ka hadla qofka waxa oo doortay run miyaa misa been', '2026-01-24T14:34:33Z'::timestamptz),
('5dbf4d6d-ce6b-5fda-99d5-9d2634b203bd'::uuid, 3511, 11864, 'The split-half technique is a popular method used in quantitative research to measure the internal consistency reliability of a test, survey, or questionnaire. It essentially checks if all parts of the assessment are contributing equally to what is being measured.

Here is a breakdown of the procedure, followed by practical examples.
The Split-Half Procedure

1. Administer the Instrument
You give the entire test or survey to a sample group of participants in a single sitting.

2. Split the Items
Once the data is collected, you divide the test items into two equal halves. The most common methods for splitting include:

    Odd-Even Split: Grouping all odd-numbered questions into one half and all even-numbered questions into the other. This prevents issues like participant fatigue from skewing the results of the second half.

    Random Split: Randomly assigning half the questions to one group and the remaining half to the other.

    Note: Simply splitting the test into the "first half" and "second half" is generally avoided, as participants often get tired or rushed toward the end, which can artificially alter the scores.

3. Calculate Scores for Each Half
For every single participant, you calculate two separate total scores: one for the first half of the items, and one for the second half.

4. Correlate the Halves
You run a statistical correlation (typically a Pearson correlation coefficient) comparing the scores from the first half against the scores from the second half across all participants. A high correlation indicates that both halves are measuring the same construct consistently.

5. Apply the Spearman-Brown Correction
Because splitting the test cuts its length in half—and shorter tests are inherently less reliable than longer ones—the initial correlation will underestimate the true reliability of the full test. To fix this, you apply the Spearman-Brown prediction formula to adjust the correlation coefficient and estimate the reliability of the entire, intact instrument. When running data through software like SPSS, this correction is usually calculated automatically.
Real-Life Examples

Example 1: Stock Assessment Quality Checklist
Imagine you are supervising a data collection team assessing the quality of fish delivery at a market. You use a 20-item quantitative checklist where observers score the condition of the catch. To ensure your checklist is a reliable measurement tool, you split the data. You compare the scores from the odd-numbered checklist items against the even-numbered items for a batch of deliveries. If the correlation is high (e.g., 0.85), you can be confident that the entire 20-item checklist consistently measures fish quality, rather than having conflicting or confusing metrics within the tool.

Example 2: Public Health Survey
Suppose you are conducting research for a public health initiative and distribute a 40-question survey measuring community access to clean water. After collecting the responses, you randomly split the 40 questions into two sets of 20. If a respondent scores highly on the first set of 20 questions, they should ideally score highly on the second set as well. If the statistical correlation between the two sets is low, it suggests some questions are poorly phrased or are measuring something else entirely, prompting you to revise the survey.', '2026-04-21T17:45:09Z'::timestamptz),
('fad1ccfb-d0b7-5d10-ac07-cfd17cff2564'::uuid, 3511, 11897, '💯', '2026-04-26T10:43:04Z'::timestamptz),
('e9b894e6-981d-5589-9366-2eeeb041939a'::uuid, 3511, 11863, 'Perceived', '2026-04-27T07:16:49Z'::timestamptz),
('749a4fa0-0c74-5308-98c7-e7afd96ef247'::uuid, 4181, 6481, 'Selecting sample
Study population...... sample 
matalada dadka cilmi barista lagu sameynayo.', '2025-10-26T09:37:37Z'::timestamptz),
('fec62bb6-064a-5829-9598-bf4b5825da32'::uuid, 4181, 11173, 'Ustaad waad mahadsan tahay,wax badana waad noo faa''iidaysay alle hakaa abaalmariye', '2025-11-04T16:35:26Z'::timestamptz),
('d05711e4-804b-5f37-826c-44fd4f32c9eb'::uuid, 4181, 11864, 'Here is a breakdown of study population groups, sample types, and the mathematical formulas used to calculate sample sizes in quantitative research.1. Study Population GroupsIn research, "population" does not just mean people; it refers to the complete set of data, individuals, or items you are studying. We divide this into three distinct tiers:Target Population: The entire, ideal group of subjects you want to draw conclusions about (e.g., "All university students in the country").Accessible Population (Study Population): The realistic subset of the target population that you actually have access to for your research (e.g., "University students enrolled in the capital city").Sample: The specific group of individuals drawn from the accessible population who will actually participate in your study and provide data.2. Sample Size Types (Sampling Methods)How you select your sample size depends on whether you need it to be statistically representative of the population.Probability Sampling (Representative)Every member of the accessible population has a known, equal chance of being selected. This allows you to make statistical inferences about the whole population.Simple Random: Subjects are chosen entirely by chance (like drawing names from a hat).Stratified: The population is divided into subgroups (strata) based on characteristics, and random sampling is done within each group.Systematic: Every $n$-th individual from a list is chosen.Cluster: Entire sub-groups (clusters) are selected randomly, rather than individuals.Non-Probability Sampling (Non-Representative)Selection is based on non-random criteria, often for convenience or to study a highly specific group. You cannot generalize these results to the broader population.Convenience: Selecting subjects who are most easily accessible to the researcher.Purposive: The researcher uses their judgment to select subjects who are most useful to the purposes of the study.Snowball: Existing study subjects recruit future subjects from among their acquaintances.3. Common Sample Size FormulasCalculating the correct sample size ensures your study has enough statistical power to draw valid conclusions without wasting resources.A. Cochran’s Formula (For Large or Infinite Populations)When your target population is massive or unknown, you use Cochran''s formula. It focuses on the desired level of precision, confidence level, and the estimated proportion of the attribute present in the population.$$n_0 = frac{Z^2 p q}{e^2}$$$n_0$ = The required sample size.$Z$ = The Z-value representing your confidence level (e.g., 1.96 for a 95% confidence level).$p$ = The estimated proportion of the population that has the attribute in question (if unknown, 0.5 is used for maximum variability).$q$ = $1 - p$ (the proportion that does not have the attribute).$e$ = The desired margin of error (e.g., 0.05 for $pm$ 5%).B. Finite Population CorrectionIf your population is relatively small and known, the sample size calculated by Cochran''s formula ($n_0$) will be unnecessarily large. You adjust it using the finite population correction formula:$$n = frac{n_0}{1 + frac{n_0 - 1}{N}}$$$n$ = The new, adjusted sample size.$N$ = The known total population size.C. Taro Yamane’s Formula (Simplified for Known Populations)This is a highly popular, simplified formula used when the exact population size is known, and you are assuming a standard normal distribution.$$n = frac{N}{1 + N(e)^2}$$$n$ = The required sample size.$N$ = The known total population size.$e$ = The acceptable margin of error (usually 0.05).To help you understand how these variables interact in real-time—specifically how changing your margin of error or population size drastically alters the number of participants you need—you can explore the interactive calculator below.', '2026-04-25T15:10:38Z'::timestamptz),
('b883b59b-a994-5d10-bca4-3e11fba9d140'::uuid, 4181, 11863, 'Perceived', '2026-04-27T07:28:22Z'::timestamptz),
('2dbf86f0-3668-5e3f-b011-b595b8de0813'::uuid, 4182, 6481, 'Known population. Waa dad la yaqano sida campany ine ushaqeyan.

Unkown population waxa dad ku nool magalo an tiradoda la aqoon', '2025-10-26T09:45:33Z'::timestamptz),
('03ad931b-ac8a-5986-9e27-e13628f7d6f3'::uuid, 4182, 11863, 'Perceived', '2026-04-27T08:01:30Z'::timestamptz),
('11014f93-0c92-5c74-b9a6-42677a4c5876'::uuid, 4183, 11158, 'Good, thanks.', '2025-10-27T16:21:29Z'::timestamptz),
('a1792395-d5fe-5c0e-8f5b-841826b1fced'::uuid, 4183, 11542, 'there two types ampling and they are 
1:  probability sampling 
2  non probability sampling 
types of probability sampling 
1  sample random selection (qore tuur)
2  stratified sampling ( makes sub groups)
3 systematic sampling (counting for  populaiton 
4  cluster sampling  ( for large population   for example we study the quality of education of the country )
Non probability sampling 
1:convenience sampling 
2    puposive  sampling', '2026-01-24T17:11:13Z'::timestamptz),
('8d360faa-77fa-527f-a641-a2e255724a10'::uuid, 4183, 11863, 'Perceived', '2026-04-27T08:14:18Z'::timestamptz),
('18398f7a-e506-577e-acb5-20714e22ccbf'::uuid, 4183, 12746, 'Convenience	Dadka ugu fudud ee la heli karo.', '2026-10-26T15:58:42Z'::timestamptz),
('1893672e-0c84-5cb7-b934-4e4ce84d97a5'::uuid, 4183, 12746, 'Purposive	Dadka leh aqoon ama waayo-aragnimo gaar ah.', '2026-10-26T15:59:07Z'::timestamptz),
('36f05238-d864-5d22-9a06-18a80725e373'::uuid, 4183, 12746, 'Quota	Tiro go''an oo koox kasta laga doonayo.', '2026-10-26T15:59:25Z'::timestamptz),
('f2fa29d4-f80b-56ad-a819-31f921aa7c5a'::uuid, 4213, 11158, 'Good one. Thanks', '2025-10-31T13:57:37Z'::timestamptz),
('37e5f65f-3c78-5e1b-9833-0c2182551978'::uuid, 4213, 11542, 'processing data  both qualitative and quantitative
1) Editing both 
2) coding 
a) qualitative  using developing themes  while quantitative use  developing code book , pretesting the code book, coding data and verifying the code data 
3) analysing 
a) qualitative content analysis by using manual or computer 
b) quantitative using developing frame anlysis  by sung manual or computer analysis ( spps sas)', '2026-01-31T14:06:58Z'::timestamptz),
('907f6be9-816c-509c-bf81-79b902b6a66c'::uuid, 4213, 11863, 'Perceived', '2026-05-05T19:04:50Z'::timestamptz),
('8e7e2590-138f-5dc4-afed-740368e0c7a1'::uuid, 4214, 11158, 'Wonderfull. Thanks', '2025-10-31T13:59:01Z'::timestamptz),
('4bb3be0c-d752-596a-b090-c27eb07a1a01'::uuid, 4214, 11542, 'four methods for displaying data  
1) text 
2 tables 
3  graphs
4    statistical measurement', '2026-01-31T14:14:48Z'::timestamptz),
('4c40d85c-8e17-512d-b6d1-7e19157f7a48'::uuid, 4214, 10207, 'good lecture', '2026-02-09T04:42:04Z'::timestamptz),
('7ade3b43-48cd-54dd-b7d7-fd96d4d92c8d'::uuid, 4214, 11863, 'Perceived', '2026-05-05T19:13:10Z'::timestamptz),
('9b5971de-0306-5f05-8766-84107e74d07f'::uuid, 4217, 11158, 'Mashallh.', '2025-10-31T14:08:34Z'::timestamptz),
('6ea44342-5fdc-5787-a30f-4a7e6e6abec6'::uuid, 4217, 11158, 'Well done. Informativelly persented thank you prof.', '2025-10-31T14:09:19Z'::timestamptz),
('08eb5c9a-036d-52d2-9b6c-c7806ddcf3d7'::uuid, 4217, 11863, 'Perceived', '2026-05-05T19:37:31Z'::timestamptz),
('c0cc09e1-7fe0-5850-abc6-7c3f9ad22b16'::uuid, 4217, 12152, 'aad ayad umahadsantihiin team banaaadir reseach intii soowaday coureskaan aaad ayaan ufahmahay waxan rajenaa inta dhiman inuuu ilahay inuu fududeyo aniga saxiadey', '2026-07-18T05:00:58Z'::timestamptz),
('0851731f-5ccf-5cd4-b41d-cd508eed5ff9'::uuid, 4303, 6849, 'Save the data', '2025-11-27T11:57:20Z'::timestamptz),
('ced30d30-1f58-5563-a5d8-8c022adc755e'::uuid, 4303, 11469, 'Hi', '2026-01-02T18:35:29Z'::timestamptz),
('0bc041b2-5fe6-5d80-b2c6-6c341bb60187'::uuid, 4303, 12710, 'Ok', '2026-10-11T19:59:05Z'::timestamptz),
('08569aa5-99d7-518f-9264-d284744aadca'::uuid, 4500, 11542, 'Ethics #
To avoid  the following
1)  breaching( jabiso ama burburiso)  confidentiality 
2  introducing bias 
3    using information improperly 
4  causing harm to individuals', '2026-01-28T13:50:05Z'::timestamptz),
('3a32a612-8d9e-5e7d-b94c-c6a915beb01f'::uuid, 4500, 11542, 'ethics consideration from secondary data
1;  plagiarism  25% oo copy waa possible 
2 informed consent inaad war galiso waaye 
3 mis presentation data 
4 mis presentation  data', '2026-01-28T13:58:04Z'::timestamptz),
('2d2873b1-fcdb-5bea-aad6-4d6c554c8340'::uuid, 4500, 11542, 'Ethics about participants 
1) maintaining confidentiality
2)  providing incentive( before data collection
3)seeking sensitive information   ( questions about sexual behavior , drugs sue', '2026-01-31T13:38:06Z'::timestamptz),
('57861053-508d-5980-87d5-774851d47f22'::uuid, 4500, 10207, 'yes end', '2026-02-09T04:39:52Z'::timestamptz),
('cfd4d0c2-ce41-5fd8-a9af-30e6684f49fc'::uuid, 4500, 11863, 'Perceived', '2026-04-27T10:04:19Z'::timestamptz),
('90c161a8-c0d0-5c8f-9773-057d644e5a5b'::uuid, 4518, 6600, 'Project Proposal: Construction of a Primary School in Hodan District

1. Project Title
Construction of a Community Primary School in Hodan District, Mogadishu, Somalia

2. Implementing Organization
Hodan Youth Development Foundation (HYDF)

3. Project Location
   Hodan District, Mogadishu, Somalia

4. Background and Justification
Hodan District has a growing population of school‑age children, many of whom lack access to safe and affordable primary education. Existing schools are overcrowded, and some children travel long distances or remain out of school. Education is essential for community development, stability, and youth empowerment. This project aims to address this gap by constructing a community primary school to serve vulnerable children.

5. Project Goal
To improve access to quality primary education for children in Hodan District by constructing a safe and well‑equipped primary school.

6. Project Objectives
- Build a functional primary school with adequate classrooms  
- Provide a safe learning environment for boys and girls  
- Increase school enrollment and attendance in Hodan District  
- Support long‑term community development through education  

7. Target Beneficiaries
- 300–400 primary school children (ages 6–14)  
- Teachers and school staff  
- Parents and the wider Hodan community  

8. Project Activities
- Land preparation and site clearance  
- Construction of classrooms (6–8 classrooms)  
- Construction of offices, toilets, and hand‑washing facilities  
- Provision of desks, chairs, and basic learning materials  
- Community engagement and school management setup  

### **9. Implementation Timeline**
- Project planning and approvals: 1 month  
- Construction phase: 4–6 months  
- Furnishing and school setup: 1 month  

Total duration: 6–8 months

10. Expected Outcomes
- A fully constructed and operational primary school  
- Increased access to education for children in Hodan District  
- Improved learning conditions and community participation  

11. Sustainability Plan
- Community‑based school management committee  
- Partnership with local education authorities  
- Modest school fees or donor support for maintenance  
- Ongoing teacher training and community involvement  

12. Monitoring and Evaluation
- Regular site inspections during construction  
- Progress reports to donors and stakeholders  
- Enrollment and attendance tracking after school opening  

13. Budget Summary (Indicative)
- Construction materials and labor  
- Furniture and learning materials  
- Water and sanitation facilities  
- Project management and monitoring', '2026-02-11T07:20:30Z'::timestamptz),
('2c5ae120-43e0-561c-8195-35abc28b8046'::uuid, 4519, 6600, 'PROJECT PROPOSAL
Project Title
Construction of a Primary School in Balcad District

1. Project Introduction
Education is a fundamental human right and a key driver of sustainable development. This project proposes the construction of a fully functional primary school in Horseed Village, Balcad District, Somalia. The school will provide safe, inclusive, and quality learning opportunities for children who currently lack access to formal education. The project is implemented by Balcad Youths Development Foundation (DYDF) with the support of UNDP.

2. Project Background
Balcad District is a semi‑rural area where access to basic education infrastructure remains limited. Horseed Village has a high number of school‑age children, many of whom are either out of school or learning in unsafe, temporary structures. Years of conflict, poverty, and weak infrastructure have significantly affected the education sector. Community members have consistently expressed the urgent need for a permanent primary school.

3. Problem Statement of the Project
Children in Horseed Village face:

Lack of nearby primary schools

Overcrowded or unsafe learning spaces

High dropout rates due to distance and poverty

Limited access to qualified teachers and learning materials

Without intervention, many children risk missing basic education, leading to long‑term social and economic challenges.

4. Project Goals
To improve access to quality and safe primary education for children in Horseed Village, Balcad District, through the construction and operationalization of a permanent primary school.

5. Target Group
Primary school‑age children (6–14 years)

Orphaned and vulnerable children

Girls and children from low‑income households

6. Project Inputs
Financial resources (USD 500,000)

Construction materials and labor

Educational furniture and equipment

Teaching and learning materials

Technical expertise and project staff

7. Project Beneficiaries
Direct Beneficiaries
400–500 primary school children

Teachers and school administrators

Indirect Beneficiaries
Parents and caregivers

Local community members

Local education authorities

8. Partnership and Collaborations
UNDP – Funding and technical support

Local Education Authorities – Oversight and curriculum alignment

Community Leaders – Mobilization and ownership

Balcad District Administration – Coordination and approvals

9. Project Activities
Community consultation and mobilization

Site identification and land preparation

Construction of classrooms, offices, and sanitation facilities

Installation of water and hygiene facilities

Procurement of desks, chairs, and learning materials

10. Other Project Activities
Establishment of a School Management Committee

Teacher recruitment and basic training

Enrollment campaign focusing on girls

School opening and community awareness events

11. Project Challenges
Security and access constraints

Rising construction material costs

Weather‑related construction delays

Limited local technical capacity

12. Project Outputs
One fully constructed primary school

8–10 equipped classrooms

Safe water and sanitation facilities

Functional school management system

Increased school enrollment and attendance

13. Implementation Plan
The project will be implemented over 24 months:

Months 1–3: Planning, approvals, and procurement

Months 4–18: Construction phase

Months 19–22: Furnishing and staffing

Months 23–24: School opening and handover

14. Project Logic Framework (Logframe)
Hierarchy
Description
Goal
Improved access to primary education
Purpose
Operational primary school in Horseed Village
Outputs
Classrooms, facilities, trained staff
Activities
Construction, furnishing, training
Indicators
Enrollment numbers, school completion
Assumptions
Security and community support
15. Project Work Plan
Monthly construction milestones

Quarterly progress reviews

Regular stakeholder meetings

Continuous community engagement

16. Project Monitoring and Evaluation
Baseline data collection

Monthly monitoring reports

Mid‑term evaluation

Final project evaluation

Reporting to UNDP according to guidelines

17. Project Sustainability
Community‑based school management

Partnership with Ministry of Education

Local teacher recruitment

Small community contributions for maintenance

Continued donor engagement

18. Project Budget
Total Budget Required: USD 500,000

Budget Category
Estimated Cost (USD)
Construction & Labor
300,000
Furniture & Equipment
80,000
Water & Sanitation
50,000
Project Management
40,000
Monitoring & Evaluation
20,000
Contingency
10,000
Total
500,000
Project Details
Implementing Agency: Balcad Youths Development Foundation (DYDF)

Location: Horseed Village, Balcad District, Somalia

Duration: 2 Years (24 Months)

Submitted to: UNDP (United Nations Development Programme)

Date of Submission: December 2021

Contact Person: Hassan Nor', '2026-02-11T08:02:37Z'::timestamptz),
('300c8208-a372-5f27-b50c-90c91fe611d2'::uuid, 4521, 6600, 'Section: Introduction to Project Report Writing
1. Introduction to Project Report
A project report is a formal document that presents detailed information about a project. It explains what the project is about, why it is needed, how it will be implemented, and what results are expected. Project reports are commonly used by organizations, donors, and institutions to support planning, decision‑making, and accountability.

2. What is Report Writing
Report writing is the process of collecting, organizing, analyzing, and presenting information in a clear and structured manner. It focuses on factual data, logical presentation, and clear conclusions. Good report writing helps readers understand project progress, challenges, and outcomes.

3. What is a Project Report
A project report is a written document that describes all aspects of a project, including objectives, activities, implementation methods, budget, timeline, and results. It may be prepared at different stages of a project, such as planning, implementation, or completion.

4. Steps to be Followed in an Effective Report
An effective project report should follow these steps:

Define the purpose of the report

Collect accurate and relevant information

Organize information logically

Use clear and simple language

Include facts, figures, and evidence

Review and edit the report before submission

5. Types of Report
There are different types of project reports, including:

Project Proposal Report – Prepared before project implementation

Progress Report – Shows ongoing project activities and achievements

Monitoring Report – Tracks performance and indicators

Evaluation Report – Assesses effectiveness and impact

Final Project Report – Prepared at the end of the project

6. Report Structure
A standard project report structure includes:

Title Page

Executive Summary

Introduction

Project Background

Objectives and Scope

Methodology / Implementation Plan

Budget

Monitoring and Evaluation

Conclusion and Recommendations

Appendices', '2026-02-11T08:04:31Z'::timestamptz),
('bb1afd05-61c8-5ba9-846e-5221ddbace41'::uuid, 4521, 6600, 'Section: Introduction to Project Report Writing (Simple Version)
1. Introduction to Project
A project is a planned activity done to solve a problem or improve something. For example, building a school or cleaning the environment. A project report tells the story of the project from start to end.

2. What is Report Writing
Report writing means writing information in a clear and organized way. It helps people understand what was done, how it was done, and what the results are.

3. What is a Project Report
A project report is a written document that explains a project. It includes the project idea, goals, activities, time, and results.

4. Steps to Follow in Writing a Good Report
To write a good report:

Know what you want to write about

Collect correct information

Write in simple and clear words

Arrange ideas in order

Check and correct mistakes

5. Types of Report
Some common types of reports are:

Project Proposal – written before starting a project

Progress Report – shows what is happening during the project

Final Report – written when the project is finished

6. Report Structure
A simple project report has:

Title

Introduction

What the project is about

What was done

Results

Conclusion', '2026-02-11T08:05:52Z'::timestamptz),
('7c39f244-3f22-5112-b1f6-d63fb518e71c'::uuid, 4524, 6600, 'PROJECT REPORT
Title
Construction of a Primary School in Balcad District

1. Introduction
This project report is about the construction of a primary school in Balcad District, Somalia. The project was planned to help children who did not have access to a safe and proper school. Education is important for the future of children and the community.

2. Objectives of the Project
The main objectives of the project were:

To build a safe and permanent primary school

To improve access to education for children

To support the development of the Balcad community

3. Project Planning
Before starting the project, meetings were held with community leaders and parents. The project site was selected, and a plan was prepared. Materials, workers, and time schedules were organized to ensure smooth implementation.

4. Project Activities
The following activities were carried out:

Clearing and preparing the land

Constructing classrooms and offices

Building toilets and hand‑washing facilities

Providing desks, chairs, and teaching materials

5. Implementation
The construction work was carried out step by step according to the plan. Local workers were employed, and regular supervision was done to ensure quality and safety. The community supported the project throughout the process.

6. Results / Outputs
The project successfully achieved the following results:

A completed primary school building

Several classrooms ready for use

Improved learning environment for children

Increased school enrollment in the area

7. Challenges
Some challenges faced during the project included:

Delay due to weather conditions

High cost of construction materials

Limited resources

Despite these challenges, the project was completed successfully.

8. Conclusion
The construction of the primary school in Balcad District was successful. The project has provided children with a safe place to learn and has improved education opportunities in the community.

9. Recommendations
Regular maintenance of the school building

Continued support from the community and authorities

Provision of more learning materials in the future', '2026-02-11T09:04:29Z'::timestamptz),
('c2727306-7075-5dac-ad54-73a2f82d2e80'::uuid, 4524, 6600, 'PROJECT PROPOSAL
1. Project Title
Construction of a Fully Equipped Primary School in Balcad District

2. Introduction
Education is a key foundation for the development of children and society. Many children in Balcad District lack access to well‑designed and fully equipped school facilities. This project proposal aims to construct a modern primary school that provides quality education, religious support, and physical development facilities for boys and girls.

3. Project Background
Balcad District has a high number of school‑age children from Grade 1 to Grade 8. Existing schools are overcrowded and lack proper classrooms, sanitation, playgrounds, and religious facilities. The community has identified an urgent need for a comprehensive school that supports academic, physical, and moral development.

4. Problem Statement
The main challenges faced by children in Balcad District include:

Insufficient number of classrooms

Overcrowded learning environments

Lack of libraries, consultation rooms, and offices

Poor sanitation and wudu (ablution) facilities

No playgrounds or sports areas for physical activities

Without proper facilities, students’ learning and well‑being are negatively affected.

5. Project Objectives
The objectives of this project are:

To construct a fully equipped primary school for Grades 1–8

To provide safe and spacious classrooms for effective learning

To support students’ religious, physical, and social development

To improve access to quality education in Balcad District

6. Estimated School Facilities
The proposed school will include the following facilities:

Academic Facilities
12 classrooms, each designed to accommodate 30–50 students

Grades covered: Grade 1 to Grade 8

Library with reading and learning resources

Consultation / counseling room

Administrative offices for school management

Religious Facilities
Prayer masjid with separate areas for boys and girls

Wudu (ablution) areas for washing and taking ablutions

Sanitation Facilities
Separate toilets for boys and girls

Hand‑washing facilities

Sports and Physical Development Facilities
Football playground

Basketball court

Futsal ground

Running track/area for exercise and running competitions

Sports and exercise equipment for students

7. Target Beneficiaries
Students (boys and girls) from Grade 1 to Grade 8

Teachers and school staff

Parents and the wider Balcad community

8. Project Activities
Community consultation and final planning

Land preparation and construction of school buildings

Construction of masjid, toilets, and wudu areas

Development of playgrounds and sports facilities

Provision of classroom furniture and sports equipment

9. Implementation Plan
The project will be implemented over 24 months:

Months 1–3: Planning, design, and approvals

Months 4–18: Construction of classrooms and facilities

Months 19–22: Furnishing, equipment installation, and playground setup

Months 23–24: Final inspection, school opening, and handover

10. Estimated Budget
The total estimated budget for the project is USD 750,000, covering:

Construction of classrooms and offices

Library, consultation room, and masjid

Toilets and wudu facilities

Playground and sports facilities

Furniture, equipment, and supervision

11. Monitoring and Evaluation
Regular monitoring will be conducted throughout the project. Progress reports will be prepared monthly, and a final evaluation will be carried out after project completion to ensure objectives are met.

12. Sustainability
The school will be managed in cooperation with the local community and education authorities. Maintenance plans will be established, and local staff will be trained to ensure long‑term sustainability.

13. Conclusion
This project will provide a safe, inclusive, and well‑equipped learning environment for children in Balcad District. By combining academic, religious, and physical facilities, the school will contribute significantly to the future development of students and the community', '2026-02-11T09:11:28Z'::timestamptz),
('9b2c155b-6046-5559-b1a8-efd9a60c042e'::uuid, 4526, 6600, 'Section Six: Writing a Project Report
1. Introduction & Background of the Project
This section introduces the project. It explains:

What the project is about

Why the project is important

The background or context that led to the project

2. Problem Statement
This part clearly identifies the specific problem or issue the project aims to solve.
It should explain:

What the problem is

Who is affected

Why the problem needs to be addressed

3. General Objective
The general objective states the main goal of the project.
It describes what the project intends to achieve overall.

4. Reporting Project Activity One
This section explains:

The first major activity carried out in the project

How it was done

Resources used and outcomes achieved

5. Reporting Project Activity Two
Here, you describe:

The second project activity

The process followed

Results or findings from this activity

6. Reporting Project Activity Three
This section covers:

The third project activity

Steps taken

Achievements or challenges faced

7. Conclusion & Summary of the Project
This part summarizes:

Key activities and findings

Whether the project objectives were achieved

Overall outcomes of the project

8. Report
This is the final compiled document, presenting all sections in a logical and professional manner.', '2026-02-11T09:28:42Z'::timestamptz),
('e15ce7df-a9f7-52b2-b318-a82eb2b380d4'::uuid, 4526, 6600, 'SAMPLE PROJECT REPORT
Title: Improving Customer Service in ABC Company
1. Introduction & Background of the Project
This project focuses on improving customer service in ABC Company. Customer satisfaction plays an important role in business success. Recently, ABC Company has received complaints related to delayed responses and poor communication with customers. This project was carried out to study the existing customer service system and suggest improvements.

2. Problem Statement
ABC Company is facing challenges in handling customer complaints efficiently. Customers experience long waiting times and delayed feedback, which affects customer satisfaction and loyalty. There is a need to identify the causes of these issues and propose suitable solutions.

3. General Objective
The general objective of this project is to improve the quality and efficiency of customer service at ABC Company in order to increase customer satisfaction.

4. Reporting Project Activity One
The first activity involved collecting information about the current customer service process. Data was gathered through interviews with staff members and a review of customer complaint records. This helped in understanding how customer issues are currently handled.

5. Reporting Project Activity Two
The second activity focused on identifying the major problems in the customer service system. The collected data was analyzed to find common complaints such as delayed responses and lack of proper communication. This analysis highlighted areas that needed improvement.

6. Reporting Project Activity Three
The third activity involved proposing solutions to improve customer service. Suggestions included staff training, introducing a customer complaint tracking system, and setting response time standards. These solutions aim to improve efficiency and customer satisfaction.

7. Conclusion & Summary of the Project
In conclusion, the project identified key problems affecting customer service at ABC Company. The findings show that improving communication, staff skills, and response time can significantly enhance customer satisfaction. The project objectives were successfully achieved.

8. Report
This project report presents a systematic study of customer service challenges at ABC Company and provides practical solutions for improvement. The recommendations can help the company deliver better service and strengthen customer relationships.', '2026-02-11T09:29:24Z'::timestamptz),
('d8f324a9-201b-512e-9db6-c52ae0e8fc8b'::uuid, 6333, 9320, 'project relating 1. private 2. public', '2025-12-16T04:00:35Z'::timestamptz),
('d2355fc8-9e8e-5bc1-9d46-328c9965a56c'::uuid, 6338, 5774, 'Juy', '2025-10-27T10:00:07Z'::timestamptz),
('6225e417-4743-50c9-9d99-78c36377e536'::uuid, 6338, 11304, 'Muhiimadda mashruucu ugu xirmaayo istaraatiijiyadda ururka waa:

➡️ Mashruuca wuxuu noqonayaa mid qiimo leh
➡️ Waxaa la helaa taageero iyo maalgelin
➡️ Waxaa kordhaya fursadda guusha
➡️ Ma jiro kheyraad la iska lumiyo
➡️ Ururku wuxuu noqdaa mid tartan leh', '2025-11-14T19:37:58Z'::timestamptz),
('e2e4e752-c8fd-5f7d-a8e8-45b34ff0b89a'::uuid, 6338, 11304, 'Compression of the Product Life Cycle =
➡️ Yaraynta waqtiga wareegga nolosha alaabta.
➡️ Dedejinta hal-abuurka ilaa suuq-geynta.
➡️ Helista tartan-darro iyo kharash yarayn.', '2025-11-14T19:42:47Z'::timestamptz),
('b4974216-8e1d-599e-afdb-88460478c70a'::uuid, 6338, 11304, 'Waa maxay Triple Bottom Line?

Triple Bottom Line waa qaab ururku ku cabbiro guushiisa iyadoo aan lagu eegin faa’iidada keliya (profit), balse lagu daro laba arrimood oo kale:

People – Saameynta ururka ku leeyahay bulshada

Planet – Saameynta ururka ku leeyahay deegaanka

Profit – Faa’iidada dhaqaale', '2025-11-14T20:09:40Z'::timestamptz),
('1f27c05e-b9c1-57e5-b5a1-69b487b4ea3d'::uuid, 6338, 11304, 'aa maxay "Increase Customer Focus"?

Waa istaraatiijiyad ururku ku kordhinayo fiirsashada, fahamka, iyo daryeelka macaamiisha si loo qanciyo loona kordhiyo daacadnimadooda (loyalty).
Ujeedadu waa in ururku noqdo mid ku wajahan macaamilka marka laga bilaabo adeegga, suuq-geynta, ilaa horumarinta alaabta.

⭐ Sida loo kordhiyo Customer Focus
1️⃣ Faham baahida macaamiisha

Ururka waa inuu qabtaa:

surveys

feedback

interviews

monitoring social media

Si loo ogaado:
→ waxa ay rabaan
→ waxa ay ka xumaadaan
→ waxa ay doorbidaan

2️⃣ Adeeg macmiil oo wanaagsan (Customer Service)

jawaab degdeg ah

ixtiraam iyo akhlaaq

xallin dhibaatooyinka macaamiisha si degdeg ah

taageero joogto ah (after-sales support)

3️⃣ Personalization

Macaamiisha waxay rabaan in loo arko individuals:

alaab loogu habeeyo

fariimo gaar ah

adeeg ku saleysan doorbidkooda

4️⃣ Horumar joogto ah (Continuous Improvement)

hadalka macaamiisha waa in laga faa’iidaystaa

waxyaabaha khaldan waa in la saxo

alaab iyo adeeg waa in si joogto ah loo hagaajiyaa

5️⃣ Isgaarsiin wanaagsan

Ururku waa inuu si cad uga hadlaa:

qiimaha

ballan-qaadka

waqtiga adeegga

warbixin kasta oo isbeddel ah

6️⃣ Shaqaalaha ku tababaran customer care

Shaqaale kasta waa inuu fahmaa:

sida loo maareeyo cabasho

sida loo dhiso kalsooni

sida loo xaliyo mushkilad

⭐ Faa’iidada kordhinta Customer Focus
✔️ 1. Macaamiisha ayaa noqda kuwa soo laabta

Daacadnimadu way kordhaa.

✔️ 2. Dakhliga iyo faa’iidada ayaa kordha

Macaamiil faraxsan → iib badan.

✔️ 3. Reputational advantage (sumcad fiican)

Dadku waxay kuu keenaan macaamiil kale (word-of-mouth marketing).

✔️ 4. Tartanka ayaad kaga guuleysanaysaa shirkadaha kale

Adeeg macaamiil oo wanaagsan waa hub adag.

✔️ 5. Yarayn cabashooyinka iyo khilaafka', '2025-11-14T20:17:59Z'::timestamptz),
('9e5618d9-9c70-5f45-94de-926d0c5bd9ae'::uuid, 6349, 11304, '1. Organization Strategy (Istaraatiijiyadda Ururka)

Organization Strategy waa qorshaha fog ee ururku ku gaaro yoolalka uu hadafka ka dhigtay.
Waxay tilmaamaysaa:

Halkee ururku rabaa inuu gaaro?

Maxaa muhiim u ah?

Sidee loo gaari doonaa?

Istaraatiijiyaddu waxay ka koobnaan kartaa:
✔️ Horumarinta suuqa
✔️ Kordhinta faa’iidada
✔️ Hagaajinta adeegga
✔️ Yaraynta kharashaadka
✔️ Ilaalinta deegaank

🔍 2. Project Selection (Xulashada Mashruuca)

Project Selection waa habka ururku ku doorto mashruuca ugu fiican ee la fulinayo, iyadoo lagu saleynayo istaraatiijiyadda.

Ururku kuma bilaabo mashruuc kasta ee lama filaan ah — wuxuu doortaa mashruuca u dhow yoolalka istaraatiijiga ah.', '2025-11-15T06:42:54Z'::timestamptz),
('706fb3f7-3fd6-56c3-8a45-1d7877319602'::uuid, 6351, 11304, 'Dimensions of Strategic Management waxaa loola jeedaa dhinacyada ama qaybaha muhiimka ah ee ka kooban geeddi-socodka maareynta istaraatiijiyadda.
Hoos waxaa ku qoran 3-da dimension ee ugu waaweyn:

🎯 1. Strategic Analysis (Falanqaynta Istaraatiijiyadda)
Tani waa meesha lagu ogaado:


Xaaladda hadda jira (current situation)


Fursadaha (opportunities)


Caqabadaha (threats)


Awoodaha gudaha (strengths)


Tabar-darrada (weaknesses)


Tusaalooyin:


SWOT analysis


PESTLE analysis


Industry analysis


➡️ Waxa lagu weydiinayo: Halkee joognaa?

🎯 2. Strategy Formulation (Samaynta Istaraatiijiyadda)
Tani waa meesha:


Laga sameeyo yoolalka (goals)


Laga doorto qorshaha saxda ah


Amoorka loo dhigayo mustaqbalka


Tusaalooyin:


Go’aaminta jihada ururka (direction)


Dooro tartan-darro (competitive strategy)


Dejinta qorshaha 3–5 sano ee ururka


➡️ Waxa lagu weydiinayo: Xaggee rabnaa inaan gaarno?

🎯 3. Strategy Implementation (Hirgelinta Istaraatiijiyadda)
Tani waa:


Fulinta qorshaha la sameeyey


Qaybinta kheyraadka


Maareynta shaqaalaha


Kormeerka iyo hoggaaminta


Tusaalooyin:


Qorshaynta mashruuca (project planning)


Maalgalinta


Gudashada mashaariicda (project execution)


Habeynta shaqaalaha


➡️ Waxa lagu weydiinayo: Sidee u gaari doonaa halkaas?

🎯 4. Strategy Evaluation & Control (Qiimaynta Istaraatiijiyadda)
Mararka qaar waxay noqotaa dimension afraad.
Tani waa:


Kormeeridda horumarka


Qiimaynta waxqabadka


Sixitaanka khaladaadka


La qabsiga isbedelka deegaanka


➡️ Waxa lagu weydiinayo: Miyaan ku soconnaa jihadii saxda ahayd?

🔥 Kooban: 3 Dimensions ee ugu muhiimsan
DimensionMicnahaAnalysisOgaanshaha xaaladdaFormulationSamaynta istaraatiijiyaddaImplementationHirgelinta istaraatiijiyaddaEvaluation (optional)Kormeer iyo sixid

Haddii aad rabto, waxaan kuu diyaarin karaa:


Qoraal gaaban oo imtixaan u fudud


Multiple choice questions


Ku celcelin (revision) oo Somali fudud ah


Sheeg waxaad u baahan tahay.', '2025-11-16T19:05:31Z'::timestamptz),
('209949ac-7b73-5c20-8a82-fd41e74f38ff'::uuid, 6398, 6600, 'Section: Agile Approaches
1. Introduction to Agile with Scrum
Agile is a flexible project management approach focused on delivering value through small, iterative improvements. Scrum is one of the most widely used Agile frameworks, emphasizing teamwork, transparency, and continuous improvement.

2. Introduction to Scrum
Scrum is an Agile framework used to manage complex work. It breaks work into short cycles called sprints, allowing teams to adapt quickly to change and deliver working results regularly.

3. Scrum Roles
Product Owner – Defines product goals and prioritizes the backlog.

Scrum Master – Facilitates Scrum practices and removes obstacles.

Development Team – Builds and delivers the product increment.

4. Scrum Meetings
Sprint Planning – Plan work for the upcoming sprint.

Daily Scrum – Short daily sync meeting.

Sprint Review – Review completed work with stakeholders.

Sprint Retrospective – Reflect and improve processes.

5. Scrum Artifacts
Product Backlog – Ordered list of all work items.

Sprint Backlog – Tasks selected for the current sprint.

Increment – The usable product delivered at the end of a sprint.', '2026-02-11T07:13:00Z'::timestamptz),
('bbbbe1d6-39ca-5c10-bd51-57ee48770ac8'::uuid, 6398, 6600, 'Agile (Scrum) Example: Smartphone Production at Transsion
Scenario
Transsion wants to launch a new smartphone model optimized for African markets, focusing on battery life, camera quality, and dual‑SIM performance.

Scrum Roles
Product Owner: Market/Product Manager at Transsion

Defines customer needs (long battery, strong night camera, affordable price).

Scrum Master: Project Manager / Process Lead

Ensures Scrum process is followed and removes blockers.

Development Team:

Hardware engineers, software developers, camera tuning engineers, QA testers, and supply‑chain engineers.

Sprint Example (2‑week Sprint)
Sprint Planning
The team selects tasks such as:

Optimize battery management software

Tune camera for low‑light performance

Test dual‑SIM network stability

Daily Scrum
Each day, the team answers:

What did I complete yesterday?

What will I work on today?

Are there any blockers?
Example blocker: delayed camera sensor samples from supplier.

Sprint Review
At the end of the sprint:

Demonstrate improved battery performance (+10% screen‑on time)

Show night‑mode camera samples

Review test results with product and marketing teams

Sprint Retrospective
The team discusses:

What went well (fast camera tuning feedback)

What didn’t (supplier delays)

Improvements (earlier supplier coordination next sprint)

Scrum Artifacts
Product Backlog:

Improve battery life

Enhance camera night mode

Reduce production cost

Sprint Backlog:

Battery software optimization

Camera tuning tests

Increment:

A working smartphone prototype ready for pilot production', '2026-02-11T07:14:54Z'::timestamptz),
('324773f5-1c24-5ad0-880c-210e2b0e0a2f'::uuid, 7537, 11194, '1.1: Five elements to develop a research topic:
-Two variables 
1. Independent Variable ----couse
2. Dependent Variable -------Effect
3. Key words
Positive research topic: The role, importance, significance 
Negative research topic: The effect, impact, influence, etc
The relationship: the relationship between,
4. Prepositions: of, on, and , in, at, among , towards, etc
5. Specific Area: e.g: Mogadishu', '2025-11-10T02:17:46Z'::timestamptz),
('cbf837e7-84d6-541e-b36f-f8d50ba3d6ce'::uuid, 7537, 4689, 'Two variable 
1.indepent variable
2.dependent variable
3.key words
4.prepositions
5.specific area', '2025-12-09T06:30:17Z'::timestamptz),
('84ef5d51-c53f-58bb-b0f9-b34f7161decd'::uuid, 7537, 11791, 'The five element to develop a research topic

IV = cause 
Dv = Effect 
Keyword =  
•	Positive = the role , importance, significance
•	 negative = the effect, impact, influence 
•	the relationship, the relationship between 
Proportions
Of, on, and, in, at, among, towards,etc.
Specific area = Somalia, city, university, company', '2026-03-13T11:52:54Z'::timestamptz),
('f41fc5fb-f12b-5d6d-b3db-433a4c2f8c23'::uuid, 7537, 11954, 'Today I am verry happy and honoured to start research methodology practice by here', '2026-05-12T17:58:56Z'::timestamptz),
('d4d009ef-66d9-5eda-b75a-0e6de1177cbf'::uuid, 7537, 11973, 'The five elements to develop topics are 
1. Independent variables (cause)
2. Dependent variables (effect)
3. Key words
A positive research topic:role,importance,significance etc 
B negative research topic:
The effect,impact, influence…etc 
C relationship 
4 prepositions 
5. Specific area', '2026-05-22T12:41:37Z'::timestamptz),
('9dc34ac5-3494-55c0-9575-e6251e38d9f0'::uuid, 7537, 11926, '1 iv
2 dv 
3 key words 
4 prepositions 
specific area', '2026-05-24T19:00:03Z'::timestamptz),
('574037e0-fc62-5b27-a20f-6a9af97724d6'::uuid, 7538, 4689, 'Risk factors=iv
Anemia=dv', '2025-12-15T05:46:27Z'::timestamptz),
('4c4a8bc4-92e5-5772-a6e1-55a1846aeb7e'::uuid, 7538, 11404, '10/10', '2025-12-22T09:23:38Z'::timestamptz),
('b3a380a2-040c-5b05-9e79-774efc2e36c8'::uuid, 7538, 11504, 'Anemia waa IV.
Pregnancy waa DV', '2026-01-08T13:00:04Z'::timestamptz),
('3e3098db-966e-5841-a5c1-5ea865e60b75'::uuid, 7538, 11586, 'Factors (Iv) and Anemia among pregnancy (Dv)', '2026-05-07T06:57:17Z'::timestamptz),
('3570d92c-7989-5abf-acfa-785044005c35'::uuid, 7538, 12609, 'Thanks', '2026-10-18T12:09:08Z'::timestamptz),
('9e699f8f-ff45-53b7-830f-1511edc5da51'::uuid, 7539, 4689, 'Chapter two your previous events of the research', '2025-12-18T08:11:13Z'::timestamptz),
('ede2d29f-65e4-5d0d-a7ae-f3f2561c448d'::uuid, 7539, 4689, 'Some times chapters can be six chapters,which can be chapter five:discussion while chapter six will be Conclusion and recommendations', '2025-12-18T08:21:17Z'::timestamptz),
('ae336b8b-7a31-573f-a983-38955fb43530'::uuid, 7539, 4689, 'Proposal consist of  title  ,planing and conducting', '2025-12-18T08:27:53Z'::timestamptz),
('d325c858-56ad-5e8e-bc7d-b7625f6b2472'::uuid, 7539, 4689, 'Prosal use future tense', '2025-12-18T08:29:16Z'::timestamptz),
('a16da9e2-57c7-5c18-ae3a-07968154c684'::uuid, 7539, 4689, 'Dissertation use past such as was or were', '2025-12-18T08:29:59Z'::timestamptz),
('2df87e59-c8c0-5cb1-adfd-445bb4fe982a'::uuid, 7539, 11158, 'Good job.', '2026-02-02T16:06:10Z'::timestamptz),
('fef7a227-77fd-501d-85a4-1728886fd3ff'::uuid, 7539, 11791, 'Contents of a thesis 

Preliminary Pages 
chapter one: Introduction 
chapter two: Literature review 
chapter three: methodology 
chapter four: data presentation, analyze and interpretation 
chapter five: discussion on finding, conclusion and recommendation 
appendices 

Three phases:
choosing a topic
proposal 
dissertation', '2026-03-13T13:26:40Z'::timestamptz),
('146c3ef3-9946-5724-a02a-37606c3b934a'::uuid, 7541, 9858, 'The role of motivation on employee productivity at Mogadisho university somali.', '2025-10-26T11:27:03Z'::timestamptz),
('6cbc596e-d093-5fb9-a24a-324722bb0db8'::uuid, 7541, 11434, 'Thanks, well understood.', '2026-01-12T18:41:15Z'::timestamptz),
('ca6bf539-4f9e-54cf-af86-a468f4c9a511'::uuid, 7541, 5447, 'Ustaad marka hore waa mahadsan tahey qeybtan Waxa xoga mugdi iga jira Marki la sameynaayo Headings. Waxan Rabey in aad ii if tiimiso wan ku salami', '2026-04-13T05:45:31Z'::timestamptz),
('2b9961fe-1cd8-5997-9051-47b209c6f39c'::uuid, 7541, 3454, 'Okey', '2026-04-16T08:28:46Z'::timestamptz),
('dd55bd1a-0ffd-5040-8763-f4118c8ff622'::uuid, 7541, 11813, 'Wan fahmay m.a', '2026-07-23T10:38:44Z'::timestamptz),
('4af0d3dd-be64-52f4-8d6e-fd2dbf5ebb71'::uuid, 7541, 11865, 'Headings ka sida loo sameynayo waan ku wareeray....', '2026-08-09T17:18:58Z'::timestamptz),
('6ac3ba9e-33de-5c02-a211-349b7922ff97'::uuid, 7542, 9858, 'Good lesson', '2025-10-26T11:27:28Z'::timestamptz),
('7bb92545-4eab-5e41-82e4-65172d41695e'::uuid, 7542, 9858, 'Good', '2025-10-26T11:27:49Z'::timestamptz),
('f7a1daac-58d0-522d-8fb5-6957683aef70'::uuid, 7542, 10193, 'I will upload when i completed', '2025-12-01T13:30:08Z'::timestamptz),
('fba0427a-8631-5441-9ee4-ad6e94990405'::uuid, 7542, 5769, 'The background of the study contains:
1. Historical Perspective
2. Theoretical Perspective
3. Conceptual perspective
4. Contextual perspective', '2026-02-10T11:17:57Z'::timestamptz),
('f660cea3-c58e-57be-ad2d-010625c4acbd'::uuid, 7542, 2057, 'good jab', '2026-05-08T04:25:34Z'::timestamptz),
('2861ab18-f22f-547e-a986-3bc8e7f30f82'::uuid, 7542, 12439, 'Sidee ku ogaan karaa page tahay', '2026-08-13T10:31:48Z'::timestamptz),
('975f0c87-b2e3-5f59-b3e0-9f401b2c1293'::uuid, 7543, 9858, 'Literature review', '2025-10-26T11:28:57Z'::timestamptz),
('548edf19-a001-550f-80c6-97f4d6d5b38d'::uuid, 7543, 5769, 'The three cases that the problem statement should contain:
1. How was / should the situation actually intended to be?
2. How is the current situation or case now?
3. How the situation should be based on the solution you provided.', '2026-02-13T07:20:20Z'::timestamptz),
('5febd981-cb1f-5465-aeef-1c6dc2d68749'::uuid, 7543, 3454, 'Ideally 
Reality 
Consequences', '2026-04-23T17:08:30Z'::timestamptz),
('602f635d-e598-5233-a1a7-a310410bcff1'::uuid, 7544, 11158, 'Well done. Ustaad', '2026-02-03T07:33:09Z'::timestamptz),
('c38694f7-e2c6-549c-b9ce-8a537a16fee2'::uuid, 7545, 3454, 'Content scope 
Geographical scope 
Time scope', '2026-04-23T18:11:36Z'::timestamptz),
('e6d8fe50-9a43-5603-96f4-82801564f25b'::uuid, 7547, 11323, 'Excellent Presentation Eng.', '2025-12-22T17:14:48Z'::timestamptz),
('91ce113e-1c43-5429-a9b5-d5a714dbeb30'::uuid, 7547, 11158, 'Wonderfull.', '2026-02-04T09:51:28Z'::timestamptz),
('e71282fe-8630-5088-bdd3-a4e0852396ea'::uuid, 7547, 11698, '10/10', '2026-03-07T13:41:52Z'::timestamptz),
('f0f65750-aaf7-50cf-ab02-174bde3539eb'::uuid, 7547, 11530, 'Ok', '2026-06-08T09:41:33Z'::timestamptz),
('7c9798f5-ffd2-54b2-9e1c-fb61dcc78f7e'::uuid, 7550, 11158, 'Well done teacher', '2026-02-11T16:19:15Z'::timestamptz),
('9fade173-b686-5180-8b78-95d0ef4831e4'::uuid, 7553, 9858, 'THANKS', '2026-02-06T12:40:07Z'::timestamptz),
('9751d9d9-df76-59b9-a3d7-fbe4da1fae07'::uuid, 7553, 9858, 'thanks', '2026-02-07T07:35:42Z'::timestamptz),
('533b96c0-3a76-5a4f-8339-afebb94d71d9'::uuid, 7554, 11778, 'CHAPTER THREE: RESEARCH METHODOLOGY
3.0 Introduction
This chapter will present a detailed description of the research methodology that the researcher will adopt in conducting the study on the role of revenue management in improving the financial performance of Small and Medium Enterprises (SMEs) in Mogadishu, Somalia. Specifically, this chapter will outline the research design, the study population, the sample size, the sampling techniques, the research instruments, the quality of the research, the data collection procedures, the methods of data analysis, the limitations of the study, and the ethical considerations that will guide the entire research process. The decisions made in this chapter will be guided by the nature of the research objectives and the need to ensure that the study produces valid, reliable, and credible findings that will contribute meaningfully to the existing body of knowledge on revenue management in SME contexts within developing economies such as Somalia.

3.1 Research Design
Research design refers to the overall strategy and plan that the researcher will use to integrate the different components of the study in a coherent and logical manner, thereby ensuring that the research problem will be effectively addressed (Creswell, 2014). The research design will serve as a blueprint for the collection, measurement, and analysis of data in order to achieve the stated research objectives.
This study will adopt a descriptive survey research design. A descriptive survey design is a type of quantitative research design that is used to systematically gather information about people, events, or phenomena in their natural settings without manipulation of variables (Kothari, 2004). The descriptive survey design will be appropriate for this study because the researcher will seek to describe and examine the role of revenue management practices and their relationship with the financial performance of SMEs in Mogadishu, Somalia, without introducing any experimental intervention or manipulation of the variables under study.
Furthermore, the descriptive survey design will allow the researcher to collect data from a large number of respondents within a limited period of time, making it both time-efficient and cost-effective (Bryman, 2016). The choice of this design is also justified by its ability to produce generalizable findings that will reflect the wider population of SMEs in Mogadishu. According to Mugenda and Mugenda (2003), descriptive surveys are particularly useful when the researcher aims to determine the nature of prevailing conditions and to describe relationships between variables as they exist in the field, which aligns well with the purpose of this study.', '2026-05-24T03:50:42Z'::timestamptz),
('5659d28a-dc72-5c58-a905-238102eefb8b'::uuid, 7556, 11504, '55555555555', '2026-01-13T17:50:04Z'::timestamptz),
('2409b7b8-98e7-505d-9b27-2319f4a970ae'::uuid, 7564, 10241, 'aa way slites ka', '2026-01-09T19:23:03Z'::timestamptz),
('f063e681-67f7-5757-810f-4981d55ab92a'::uuid, 7564, 9858, 'Thanks
1', '2026-02-12T07:29:53Z'::timestamptz),
('d3610787-0c7a-5c52-bda1-771629fc11cd'::uuid, 7568, 11488, 'very good thank you a Lot', '2026-04-25T18:19:56Z'::timestamptz),
('5becb4c4-0af8-5eeb-a6e0-7cfbbd298aaa'::uuid, 7582, 1990, 'kan ku xiga uma gudbayo e', '2026-03-11T07:45:04Z'::timestamptz),
('b72a59ef-c502-5d9d-9fd8-f1e017d2e7ce'::uuid, 7584, 11223, 'Thank you, sir.', '2026-02-03T12:14:59Z'::timestamptz),
('bd1ea9f9-9980-5dc5-b559-4dd21b2a7e68'::uuid, 7584, 9819, 'Mahadsanid Eng.', '2026-06-10T14:32:16Z'::timestamptz),
('10510fc2-53e4-5da9-85b5-afb0c4aedf1e'::uuid, 8266, 11516, 'Quick book  : waxaa lasoo saaray 1998 .
Waxaa soo saaray shirkada :
Waxaa dib u habeen lagu sameeyey : 2000
Waxaa lagu soo korshiyay futures badan .', '2026-01-25T05:16:00Z'::timestamptz),
('14581eb6-1b63-5ae1-bb6f-5b036fd3da54'::uuid, 8271, 11516, 'Day 2 alx : sec two - current asset - ka biloow bari i.a', '2026-01-26T05:12:36Z'::timestamptz),
('a3a77a8b-bd1a-5dbe-b607-ebe3ed488f7c'::uuid, 8277, 11581, 'Single entry and double entry System', '2026-01-18T19:40:42Z'::timestamptz),
('5922d6d2-75eb-56c3-bba2-af5522f2cb68'::uuid, 8278, 11581, 'Debit & Credit lesson', '2026-01-18T19:59:29Z'::timestamptz),
('e99cb532-d46a-5f46-8404-9f7501c05e8e'::uuid, 8906, 11276, 'Terminology of account is very important', '2025-11-11T09:37:50Z'::timestamptz),
('305ff19d-b028-5149-98e3-82ae0f62e459'::uuid, 8907, 11276, 'installation of quick book', '2025-11-11T09:42:33Z'::timestamptz),
('8fb91e8a-a630-5e7f-8f97-d8101c5aa7f3'::uuid, 8911, 11574, 'cash method, income and expenses are reported and deducted in the tax  year they are received and paid, respectively

Cash accounting is an accounting method where payment receipts are recorded during the period in which they are received, and expenses are recorded in the period in which they are actually paid.  


Cash accounting is simple and straightforward. Transactions are recorded only when money goes in or out of an account.

Under the cash method, income and expenses are reported and deducted in the tax even the tax is paid through customer  valude add tax is add to the prdouct year they are received and paid, respectively so cash method is not widley used doesn''t followo Gapp and it''s complex accrual is most used

accrual method, both income and expenses are generally reported in the tax year when they are realized


Accrual accounting is a financial accounting method that allows a company to record revenue before receiving payment for goods or services sold and record expenses as they are incurred.

why it''s more used 

The method follows the matching principle, which says that revenues and expenses should be recognized in the same period.
uses the double-entry accounting method
Accrual accounting is required for companies with average revenues of $25 million or more over three years.', '2026-01-29T07:47:37Z'::timestamptz),
('a3a21110-3aa8-5a98-ab9c-207af0cfe718'::uuid, 8912, 11574, 'to measuer liquidity of a company if we went to sell the company we will make comparison b/w current Asset and cuurent liblitiy if current asset if greater then current libility the company liquidty is cool and worths if not copmany is in risk to bank rupt 

Examples include:
Cash and cash equivalents:  money in any way electronic or not
Accounts receivable:l acaagta macamiisha ka so xaruun rabto
Inventory: albta bakharka no talo
Short-term investments : 
Notes receivable : diin macamiisha ka gatay mudo dar ka hor
Prepaid expenses (e.g., insurance premiums that have not yet expired)
Marketable securities : kharshka ina ad iska hor mariiso adoo waxba qadan wali', '2026-01-29T07:21:11Z'::timestamptz),
('dc4abe82-56e9-5a8b-bbd0-47520aefb97e'::uuid, 9776, 11469, 'Hi', '2026-01-02T18:38:42Z'::timestamptz),
('9a1a7e5d-da0e-58ea-8beb-fff699711133'::uuid, 9776, 8952, 'Wali Sofia umma fahmin qaabka loo isticmaalayo', '2026-04-13T13:08:03Z'::timestamptz),
('50db5047-a79f-590b-b30d-118be10cc771'::uuid, 9776, 11863, 'Ma arko my courses mele ku qoranthy o resourc3ska an ka dagsado', '2026-04-19T16:08:05Z'::timestamptz),
('e4440e85-61a8-5c9d-b4e2-260512dd74a5'::uuid, 9776, 12016, 'Thank you', '2026-10-07T06:49:20Z'::timestamptz),
('4d0c9534-5fcc-576c-b13c-af9773538b2a'::uuid, 10076, 10216, 'Types of account 
1. Financial account 
2. Managerial accounting', '2026-01-21T03:36:42Z'::timestamptz),
('1dfa736c-639e-50a4-a9cd-c5dbbee09f4a'::uuid, 10100, 12074, 'Credit=right 
Debit=left', '2026-08-09T05:31:14Z'::timestamptz),
('9fcc16bb-dedf-56f8-87d3-683930b686b4'::uuid, 10112, 11605, 'ml', '2026-05-17T14:53:43Z'::timestamptz),
('5fd16ef0-0365-502e-86ca-c1e84f28f9af'::uuid, 14996, 11158, 'Good.', '2026-02-11T14:30:02Z'::timestamptz),
('d096f0ee-8eff-531c-85b6-bfe7a1a4b0c3'::uuid, 14996, 6462, 'Done', '2026-03-16T17:06:51Z'::timestamptz),
('e838af53-3c72-5682-9a2a-1620b4e9f239'::uuid, 15176, 11542, 'Quantitative lee Ubaaahan statistics', '2026-02-05T13:23:43Z'::timestamptz),
('11696508-8790-5f21-bc6c-854faa8474be'::uuid, 15176, 11542, 'sababaha loo baranaayo statistics 
1) inaad rabto cilmi baaristaada in ay nqoto mid effective 
2  in inuu qofka awooda inuu aqriyo journalis', '2026-02-05T13:33:44Z'::timestamptz),
('86e3d7f7-a655-53d0-926f-62f3a9599b4e'::uuid, 15176, 11542, 'descriptive statistics only calculate the data 
while inferential statistics compare the datas', '2026-02-05T13:45:07Z'::timestamptz),
('c427a53a-660d-539f-ad61-5a83d5d94920'::uuid, 15176, 11865, 'Maanta oo ay taariikhdu ku beegan tahay 05/05/2026, waxaan si rasmi ah u bilaabay course cusub oo qayb muhiim ah ka noqon doona horumarkayga aqooneed iyo mid xirfadeed. Course-kan waxa uu i siinayaa fursad aan ku ballaariyo fahamkayga, ku horumariyo xirfadaha muhiimka ah, isla markaana aan si qoto dheer ugu dhex galo mawduucyada uu diiradda saarayo.', '2026-05-05T14:46:56Z'::timestamptz),
('9f36d40f-1e49-5d72-a2e9-aad532266109'::uuid, 15176, 11863, 'Perceived', '2026-05-15T13:31:17Z'::timestamptz),
('67ed6660-f3b1-5f8f-8fbe-0dc35fb648d1'::uuid, 15176, 11931, 'Thank you', '2026-06-11T09:27:14Z'::timestamptz),
('50ef1e09-e97d-5cd4-8abf-ef83028e6102'::uuid, 15176, 11931, 'Thank you', '2026-06-12T20:06:36Z'::timestamptz),
('e4335f11-950b-5cd9-a21f-5edea4b0b84a'::uuid, 15177, 11863, 'Perceived', '2026-05-15T13:44:48Z'::timestamptz),
('dbd35b57-df4b-5cff-871d-8e0eaa5c8e81'::uuid, 15177, 11863, 'Perceived', '2026-05-15T13:47:47Z'::timestamptz),
('3132a0b7-4432-5247-9f78-b96f4fd18591'::uuid, 15177, 11931, 'Thank you', '2026-06-13T19:23:04Z'::timestamptz),
('9016c360-b9c2-537e-b533-a40ad9e15922'::uuid, 15177, 6722, 'parameter is for population and statistics is for sample 
population is the complete set of elements being studied 
sample is some subset of population', '2026-08-16T13:52:47Z'::timestamptz),
('6cf06f2d-5087-5db3-99b5-4b5da0ac7560'::uuid, 15178, 11158, 'Good thanks.', '2025-11-15T08:35:25Z'::timestamptz),
('004ec1b3-686d-5864-9b30-442a8b4387d1'::uuid, 15178, 11542, 'Discrete variable waa variable aan lahheyn wax decimals tsuaale number of your family
cont variable decimals wey yeekankartaa sida temperature , height of the students', '2026-02-05T14:09:15Z'::timestamptz),
('c2b772eb-e5b5-5675-8a26-09e84bffc182'::uuid, 15178, 11863, 'Perceived', '2026-05-15T13:57:10Z'::timestamptz),
('1db18891-0484-5802-9a91-2eed172a90d9'::uuid, 15179, 11158, 'Thank you so much. Well done ustaadow.', '2025-11-15T08:47:04Z'::timestamptz),
('f98d603c-d9f9-5f89-90e1-a6664a64a2dc'::uuid, 15179, 11499, 'Mahadsanid Wuu fadhiyaa', '2026-02-08T08:57:53Z'::timestamptz),
('98915250-98e8-520c-b883-bc2c46a98456'::uuid, 15179, 11865, 'Levels of Measurement note 
1. Nominal: Categories only, no order or math (e.g., gender, blood group).
2. Ordinal: Ordered categories, but unequal gaps (e.g., pain level, ranks).
3. Interval: Equal intervals, no true zero (e.g., °C, IQ scores).
4. Ratio: Equal intervals + true zero, all math valid (e.g., weight, time, height).', '2026-05-06T12:00:39Z'::timestamptz),
('f1d081b7-1ff0-5042-a474-62e68dcce3b8'::uuid, 15179, 11863, 'Perceived', '2026-05-15T14:14:14Z'::timestamptz),
('20fc2e6b-f2af-5795-9b54-42764ba222bd'::uuid, 15179, 12714, 'Quali
Nominal measures is can''t any benefit to be numbered
Ordinal level is data arranged in number  
Quantity has number scale 
Interval has no zero point 
Ratio has zero point', '2026-11-14T08:05:09Z'::timestamptz),
('83f4f6a0-565b-530e-8aa9-12c33abc30b3'::uuid, 15180, 11542, 'known population is population that can be countable', '2026-02-06T13:41:07Z'::timestamptz),
('65f328c2-75fe-5bac-a0f8-654bb90de951'::uuid, 15180, 11542, 'Z  inta saxnaashaha lagu ogalahy waaye 95%, qalad kaada waa inuu noqdaa 5% e  midkle haddi Z = 99% e= 1% 
Z among 95-99%', '2026-02-06T13:50:33Z'::timestamptz),
('bef8eab0-bc6c-5c62-8251-089c23633243'::uuid, 15180, 11865, '📊 Sampling Formulas (Quick Note)
1) 🟦 Slovin’s Formula (Known Population Size)

Used when population (N) is known and you need sample size.

n = frac{N}{1 + N e^2}
	​


Where:

n = sample size
N = total population
e = margin of error (e.g., 0.05)

👉 Use when population size is known and finite

2) 🟥 Cochran’s Formula (Large / Unknown Population)

Used when population is very large or unknown.

n_0 = frac{Z^2 p (1 - p)}{e^2}

	​
Where:

Z = Z-value (e.g., 1.96 for 95% confidence)
p = estimated proportion (0.5 if unknown)
e = margin of error

👉 Use when population is large or unknown', '2026-05-06T12:23:01Z'::timestamptz),
('c8f75d9e-da3e-50ac-8c04-0cecda734a0e'::uuid, 15180, 11863, 'Perceived', '2026-05-15T14:46:29Z'::timestamptz),
('4437eb64-e67b-5326-8793-0b11143c354b'::uuid, 15181, 11542, 'convenence waa kan ugu fufud oo la isticmaalo
qutoe haddi aad wiil wareeysato waa inaad gabar warweeysataa
porpusive inaad doorato dad xog ogaal u ah arinta aad baareyso tusaale waxaad baarowsaa sidee smoke usameyaa lung ? waa ianad wareeysataa dadka cabo sigaarka
snowball waxaa loo isticmalaa marka ay adagtahy in population la helo tusaale cancer breasting', '2026-02-06T14:06:30Z'::timestamptz),
('c3bcbda7-7246-503c-a699-030c105f18eb'::uuid, 15181, 11863, 'Perceived', '2026-05-15T17:22:36Z'::timestamptz),
('c1ff90d0-f13f-5f83-b268-3a6675aed2a9'::uuid, 15181, 6722, 'sample random sampling : qoray tuur , mostly works chosen
different between random and systemic is one systemic and other is non systematic', '2026-08-24T03:51:33Z'::timestamptz),
('c54cc4fe-9b66-5278-8700-0479beabdc88'::uuid, 15181, 6722, 'sample random sampling : qoray tuur , mostly works chosen
different between random and systemic is one systemic and other is non systematic', '2026-08-24T03:51:37Z'::timestamptz),
('61191333-b2db-58f8-8e7e-ea07563f0176'::uuid, 15181, 6722, 'sample random sampling : qoray tuur , mostly works chosen
different between random and systemic is one systemic and other is non systematic', '2026-08-24T03:51:53Z'::timestamptz),
('f159f965-7473-59e6-8d4b-7542bf913158'::uuid, 15182, 11158, 'Thaks teacher.', '2025-11-15T09:46:47Z'::timestamptz),
('9cec28aa-625c-5424-8d33-bff4926c9279'::uuid, 15182, 11863, 'Perceived', '2026-05-19T01:05:27Z'::timestamptz),
('f7da14e2-489b-5a6c-87be-6500ad153fec'::uuid, 15182, 11868, 'Column 1 aad 48 ayaa ku jiro', '2026-05-22T15:15:29Z'::timestamptz),
('b136f6e4-9b38-5702-94d4-bb3e6b5f04c3'::uuid, 15183, 11158, 'Well done.', '2025-11-15T09:51:42Z'::timestamptz),
('c684151b-8ec2-581f-8b75-ea474148f6fd'::uuid, 15183, 11863, 'Perceived', '2026-05-19T01:10:19Z'::timestamptz),
('514c4bc5-eeed-5581-9e0c-e02b759938fc'::uuid, 15184, 11158, 'Well done.', '2025-11-15T10:04:22Z'::timestamptz),
('e82cd267-1db1-55a7-a2fa-eb15628ae0d9'::uuid, 15184, 10414, 'cashirka waxaa ka dhiman practice tools like aaladaha xisaabta oo qab soft ah', '2026-11-03T11:54:33Z'::timestamptz),
('b5b104d9-2258-5821-bff2-bafcac204c28'::uuid, 15185, 11158, 'Wonderfull.', '2025-11-15T10:25:18Z'::timestamptz),
('fc9469d5-4262-5fd8-9d0f-a801959c66b1'::uuid, 15186, 11158, 'So far so good, thanks.', '2025-11-15T10:39:13Z'::timestamptz),
('b9099746-bc46-55d7-9989-5d6614ece3d1'::uuid, 15187, 11158, 'Understood.', '2025-11-15T10:40:50Z'::timestamptz),
('387617d4-8e3f-5eed-93fe-761572f6b5d4'::uuid, 15189, 6481, 'Stander
Z score waa dateda sampleka ka tirsan asigo qexayo meanka deta lgu heshiska aha halku dhacayo
Percentile wa in la xisabiyo heerka classka aad ka jogo ardaygu
Quartiles waa xisabta marka afar lo qeybiyo olokala qeybinayo percentileska
Out layer marka xisabta so gasho lambar ad uga fog xisabtada', '2025-11-10T06:00:28Z'::timestamptz),
('797fdab9-6150-5fe5-84f2-9e43deda91dd'::uuid, 15189, 11499, 'waxbadan ayaan ka fahmay thanks', '2026-02-08T11:45:44Z'::timestamptz),
('4cca933e-60de-509e-882f-4b486e3b1fee'::uuid, 15189, 11542, 'percentage waa boqoleeyda  kalye adiga ku quseeso lkn percentile waa position aad ka tahay glaaska guud ahaan', '2026-02-08T17:24:45Z'::timestamptz),
('5a8f8f8a-a0dc-56a4-b4cc-9cc26d1f6d51'::uuid, 15189, 11542, 'quartiles waxaa xooga lasaraa kaliye saddex position  halka perecentile 1-100', '2026-02-08T17:27:55Z'::timestamptz),
('64a479b8-5e36-5d69-94cb-a7ef73e9b28a'::uuid, 15189, 8952, 'aad iyo aad ayaan u fahamay descriptive apllied', '2026-05-23T07:50:16Z'::timestamptz),
('5ea31a1e-38d2-51d4-96d0-8c801841a094'::uuid, 15190, 11158, 'Thanks teacher', '2025-11-15T15:12:43Z'::timestamptz),
('24a303b7-2b54-5787-b3fc-287dd750c4a7'::uuid, 15191, 11158, 'Understood.', '2025-11-15T15:18:09Z'::timestamptz),
('63c6cbe0-1bc6-56bb-93e9-1f68fe6f7271'::uuid, 15192, 11158, 'Thank you sir.', '2025-11-15T15:28:36Z'::timestamptz),
('7e0ce274-5f30-595f-9062-06f39a0e2418'::uuid, 15192, 11542, 'the outer layer  effect both mean& standard deviation', '2026-02-08T18:14:47Z'::timestamptz),
('efd65e58-f079-542d-b036-5eb3162d17a6'::uuid, 15192, 10379, 'Question-1
-Q1 = 17
-Q3 = 31
-IQR = 14
-Outlier: 54

Question-2
-Q1 = 260.5
-Q3 = 346.5
-IQR = 86
-Outliers: none', '2026-02-09T14:07:13Z'::timestamptz),
('e1f457c8-b703-5fe2-88af-8e2405979f60'::uuid, 15192, 11865, '1st Example:
Data: 24, 32, 54, 31, 16, 18, 19, 14, 17, 20
Using the IQR method: Q1 = 17, Q3 = 31, IQR = 14.
Outlier limits: −4 to 52.
Since 54 > 52, 54 is an outlier.

2nd Example:
Data: 321, 343, 350, 327, 200
Using the IQR method: Q1 = 260.5, Q3 = 346.5, IQR = 86.
Outlier limits: 131.5 to 475.5.
Since 200 lies within the limits, there is no outlier.', '2026-05-10T07:33:17Z'::timestamptz),
('3a4e3a89-ae24-5630-86e0-2daf1ed540e2'::uuid, 15192, 11870, '1) 54', '2026-05-11T14:33:02Z'::timestamptz),
('e17caf9c-e4bc-5af5-afd1-eb9048738c59'::uuid, 15193, 11158, 'Great.', '2025-11-15T15:43:06Z'::timestamptz),
('90a98ceb-817e-5484-9e7b-cfd04adb3120'::uuid, 15193, 11761, 'Casharada xagee ka dagsadaa Ustaad', '2026-03-13T16:24:21Z'::timestamptz),
('e1bb139b-3b2f-5fe7-8725-08e4d03e0e68'::uuid, 15193, 11865, 'Right Skewed (Positive Skewness):
The tail of the distribution extends toward the right side. Mean > Median > Mode.
Left Skewed (Negative Skewness):
The tail of the distribution extends toward the left side. Mean &lt; Median &lt; Mode.
Symmetrical Distribution (Zero Skewness):
Both sides are evenly balanced with no skewness. Mean = Median = Mode.', '2026-05-10T07:51:31Z'::timestamptz),
('195313a4-39ea-54c2-8ca9-ab7262567b1b'::uuid, 15194, 11158, 'Well done.', '2025-11-15T15:59:52Z'::timestamptz),
('d91e4df2-f81e-5794-92df-cebad3a918e9'::uuid, 15195, 11159, 'Nb', '2025-11-17T07:35:03Z'::timestamptz),
('08940cf8-4bec-5a18-93d5-246a7acae5ec'::uuid, 15196, 11158, 'Mashallah that was good.', '2025-11-16T09:22:40Z'::timestamptz),
('384b21aa-b953-5a7e-9c75-7afb10e8842d'::uuid, 15196, 11159, 'Favourite', '2025-11-17T07:36:18Z'::timestamptz),
('6df0f96f-a24d-59aa-90f4-73f1a955ff67'::uuid, 15197, 11158, 'Great.🙏', '2025-11-16T10:00:05Z'::timestamptz),
('0821e9d0-57f9-542b-ada4-1a3439694c77'::uuid, 15197, 11166, 'Waa fahmay .Waa Mahadsantahay Ustaadi.', '2025-11-19T06:46:52Z'::timestamptz),
('67df9047-8708-565a-932a-7857fd379578'::uuid, 15197, 6234, 'nice', '2025-11-24T12:28:00Z'::timestamptz),
('0194ea2f-8d4d-5303-80dd-08eb7f8422d5'::uuid, 15331, 11158, 'Great infor. Thanks.', '2025-11-30T08:20:34Z'::timestamptz),
('5af40db5-6364-5312-97b4-cc38249f6768'::uuid, 15331, 11499, 'Thanks eng mahadsanid wax badan ayaan kaa fahamay runtii Benaadir waa hoygeyga waxbarasho', '2026-02-05T11:43:59Z'::timestamptz),
('29c700b0-110f-551c-88d8-9095319b1bcd'::uuid, 15331, 11863, 'Perceived', '2026-06-08T14:56:41Z'::timestamptz),
('36524d76-2661-5cdd-b675-9284da861bf0'::uuid, 15332, 11158, 'Good. Well done, thanks teacher.', '2025-11-30T08:35:47Z'::timestamptz),
('e2cae13f-927d-5b1d-84a9-a661dde68542'::uuid, 15332, 11863, 'Perceived', '2026-06-08T15:02:34Z'::timestamptz),
('c216ffb9-c3e9-5f7a-9708-54271a781528'::uuid, 15333, 11158, 'Great. Thanks.', '2025-11-30T08:44:52Z'::timestamptz),
('6a945b30-f981-51fb-bfea-a6bdc5d338f3'::uuid, 15334, 11158, 'Very good. Mashallh.', '2025-11-30T08:46:38Z'::timestamptz),
('664ac4d4-78a8-50d5-948a-ed956a0d3daf'::uuid, 15336, 11158, 'Great.', '2025-12-08T11:45:58Z'::timestamptz),
('b4bdd4b7-c772-5190-86cd-38fb733252a3'::uuid, 15337, 11158, 'Understood.thanks.', '2025-12-08T12:01:28Z'::timestamptz),
('63a7fdaf-2290-5235-9fe5-a86ee9d19d64'::uuid, 15338, 11158, 'Good.', '2025-12-08T12:12:08Z'::timestamptz),
('25600e8d-9c72-54f1-9c94-b1b14c087bd0'::uuid, 15339, 11158, 'Wonderfull. Thanks.', '2025-12-08T12:18:34Z'::timestamptz),
('1b09d842-3d2c-5f59-92cd-4b0b82a533f0'::uuid, 15340, 11158, 'Well explained. Thanks.', '2025-12-08T12:20:18Z'::timestamptz),
('9845048a-a6a4-5820-b2d0-b55af1a7f10e'::uuid, 15341, 11158, 'Wonderful.', '2025-12-08T12:32:31Z'::timestamptz),
('8a38b346-9cc4-540b-89ab-2eaacf83154e'::uuid, 15342, 11158, 'Good.', '2025-12-08T12:40:08Z'::timestamptz),
('870d2550-5dbd-56b3-8b04-74d45fd407cc'::uuid, 15345, 11158, 'Very good.', '2025-12-08T12:46:14Z'::timestamptz),
('366e1dfa-8982-5819-a9c3-f329a7a5392f'::uuid, 15346, 11158, 'Excellent.', '2025-12-08T12:53:15Z'::timestamptz),
('c9580b5a-d362-5aaf-a7ef-951d315eee8d'::uuid, 15349, 11158, 'Very good .', '2025-12-08T16:01:55Z'::timestamptz),
('de742476-3481-5b4f-95b0-a15839b32e44'::uuid, 15350, 11761, 'Data intee kala dagaa', '2026-03-28T04:38:54Z'::timestamptz),
('e29dc047-8264-5ed8-89d1-59397f8bfd8f'::uuid, 15351, 11158, 'Very nice.', '2025-12-10T08:03:46Z'::timestamptz),
('3b9827cb-8302-52b8-a733-0cc91c0d9582'::uuid, 15352, 11158, 'Excellent', '2025-12-10T08:12:25Z'::timestamptz),
('e97d4e13-ec9c-5a77-8910-129b9a54bb8e'::uuid, 15352, 11864, 'How to analyse ANOVA within the group formula?
analyse>> general linear model>> repeated mesaures

How to make a post hoc?
Analyse >> compare means >> paired t test>> then create pairs', '2026-06-07T15:39:22Z'::timestamptz),
('eff09774-9a23-5f17-8466-7f618b8960c7'::uuid, 15353, 11158, 'Well understood.', '2025-12-10T08:18:05Z'::timestamptz),
('b8fb12de-c1ac-5cdc-a9ed-d39b7833df24'::uuid, 15354, 11158, 'Very good', '2025-12-10T08:26:55Z'::timestamptz),
('1c3c664b-fa8e-5dea-8a20-d065d649b7ca'::uuid, 15355, 11158, 'Well done. Thanks.', '2025-12-10T08:43:40Z'::timestamptz),
('17c7e8d9-5ef2-5db8-89ed-2098e033e0ab'::uuid, 15356, 11158, 'Good. Thanks', '2025-12-10T08:49:12Z'::timestamptz),
('36e230c1-a44d-570c-91bc-720d536af4f9'::uuid, 15362, 11499, 'wax badan ayaan ogaaday mahdsanid', '2026-03-02T16:45:31Z'::timestamptz),
('5847ed8b-c15c-53e7-b6c7-c21c621936a6'::uuid, 15805, 11866, 'Well explained Ustaad

Thanks', '2026-04-16T09:31:52Z'::timestamptz),
('8e3ab05a-7d0d-52c2-9d37-7c4bfa14cb8d'::uuid, 15805, 8952, 'Waxaa i heysto cilad cashar aan dhaqeysta ayuu i leeyahay gaadaal ugu noqo oo dhageyso waana soo dhageystay ilaa dhowr jeer ima gudbinayo maxaan sameeyaa', '2026-04-16T21:31:30Z'::timestamptz),
('c699eb54-7ddc-58cf-b62c-b0bb22fb88ae'::uuid, 15805, 11863, 'si lo habeyo mowduuc wa muhim in la aqriyo  darasdsadi hore si loga qato faham guud logana raco wadada haboon', '2026-04-19T22:49:50Z'::timestamptz),
('61f6a8c7-6e5f-5d90-9fc4-319f33dd42c9'::uuid, 15805, 7285, 'shardiga 1aad waa availability', '2026-07-07T14:47:31Z'::timestamptz),
('f8c989c5-c350-523f-bd7b-b89c53a4454b'::uuid, 15806, 11863, 'Perceived', '2026-04-27T04:25:16Z'::timestamptz),
('0230b57c-b34f-5080-9e1f-9fff78655811'::uuid, 15807, 11863, 'Perceived', '2026-04-27T04:27:21Z'::timestamptz),
('8456eb75-05c4-5074-8f72-bfae5c983f66'::uuid, 15822, 11542, 'mar hore su''aalaaha tixiaa objectives 
2   each objective baa ka sameyaa su''aalo siaan uhelo jawaabo 
3     weydii su''aalaha dadka aad rabto siaad u hesho jawaabo', '2026-01-24T13:58:34Z'::timestamptz),
('fde5d175-22e5-56f8-a073-546e6f3bd43e'::uuid, 15822, 11863, 'Perceived', '2026-04-27T07:00:09Z'::timestamptz),
('cbe081fa-9dbb-51ea-9151-70cb8af5aab5'::uuid, 15822, 11863, 'Perceived', '2026-04-27T07:04:39Z'::timestamptz),
('620dd0e9-c327-5550-bd24-e3b5188b1f9f'::uuid, 15822, 11863, 'Perceived', '2026-04-27T07:04:55Z'::timestamptz),
('ccf14548-6e7f-5959-8289-2865cec50615'::uuid, 15822, 12746, 'ambiguous: unclear', '2026-10-26T14:06:37Z'::timestamptz),
('23f1fe0c-5af7-5758-bdaa-ed521c3bb80b'::uuid, 15833, 11158, 'Great. Thanks.', '2025-10-29T12:56:25Z'::timestamptz),
('f46e9342-85bc-549d-9c77-4ee2e467128f'::uuid, 15833, 11542, 'marka aad dooraneyso topic waxaa laga rabaa inaad  ka eeegto 
1   in uu leeyahy iv and dv  oo  cad ah 
2  title waa in lagu arko taaregt population { jaamacad ,  iskuul ama wadan}
3   waa inuu soo koobi karaa main idea 
4  waa in uu ish sharxi karaa kaligiis 
5  waa in uu san ku jirin erayo lasoo gaabiye', '2026-01-25T13:39:53Z'::timestamptz),
('9064aab4-793b-55fc-bd7f-a0c3a4afec43'::uuid, 15833, 11863, 'Perceived', '2026-04-27T09:15:38Z'::timestamptz),
('9a313daf-4071-575a-9c5b-4a52e8c24d85'::uuid, 15834, 11158, 'Mashallh. Well done teacher.', '2025-10-29T13:02:37Z'::timestamptz),
('30496400-e8c3-5dfc-9710-9396a6386d73'::uuid, 15834, 11542, '5 elements that may develop research topic 
1  iv 
2 dv 
3 key words 
positive ( role, importance , significance etc)
negative words (effect ,impact , influence 
relations hip between 
4: preposition( on in and at ,among ,towards  of. 
5  specific area ( jowhar Mogadishu  )', '2026-01-25T13:55:02Z'::timestamptz),
('aa498ae7-cd55-5db3-a6e4-d5bf20782841'::uuid, 15834, 11863, 'Perceived', '2026-04-27T09:20:52Z'::timestamptz),
('e309e662-a260-5ed2-b3dc-9961b04a0f3b'::uuid, 15835, 11158, 'Wonderfull.', '2025-10-29T13:03:34Z'::timestamptz),
('aa6ef290-6876-5300-bd97-43c537810d79'::uuid, 15835, 11158, 'Amazing.', '2025-10-29T13:07:38Z'::timestamptz),
('0b1780f9-3ec2-5901-b8fb-21df92d37e04'::uuid, 15835, 11863, 'Perceived', '2026-04-27T09:33:39Z'::timestamptz),
('db994798-187d-535f-8651-d1b597580967'::uuid, 15836, 11158, 'Good job. Teacher.', '2025-10-29T13:08:42Z'::timestamptz),
('c9935c06-00d5-53cd-9c66-8d9bb4ec8bec'::uuid, 15836, 11863, 'Perceived', '2026-04-27T09:38:35Z'::timestamptz),
('f44932c5-7d2c-5c4d-a887-392fe7b14e1a'::uuid, 15837, 11158, 'Mashallh. Well understood.', '2025-10-29T13:14:18Z'::timestamptz),
('1ed55d99-9d81-5897-9c2c-1df96f630326'::uuid, 15837, 11158, 'M.a thank you.', '2025-10-29T13:21:26Z'::timestamptz),
('d7fbe7dc-ef6d-5be0-95b7-6c4604813a35'::uuid, 15837, 11865, 'Appendices ka waxaa kamid noqoya proposalka', '2026-04-22T07:13:06Z'::timestamptz),
('0bcf5e35-4516-5245-a9d0-fe32ec1406e4'::uuid, 15837, 11863, 'Perceived', '2026-04-27T09:53:14Z'::timestamptz),
('f50c8238-220c-5462-a6de-a8d092c34423'::uuid, 15837, 11897, 'Dib u aqrin', '2026-05-02T07:48:45Z'::timestamptz),
('9ba6fc11-7366-591c-8b9c-fed9a7b561b7'::uuid, 16141, 10058, 'Thanks for the overview well  apprecaited', '2025-12-12T04:22:17Z'::timestamptz),
('ac8862eb-212b-56d7-8e5e-193014297a1a'::uuid, 16141, 6481, 'manuscripts waa xogta inta ad diyarinta ku heyso
Artical waa xogta in aad dhamaystirto dirto', '2026-03-05T13:41:14Z'::timestamptz),
('12c0ac0e-7882-51f8-933b-8f9df5d3d582'::uuid, 16145, 11993, 'good answer', '2026-05-25T04:24:05Z'::timestamptz),
('72afc478-b9b8-5106-aef4-70d3d662a55a'::uuid, 16147, 5929, 'Thanks', '2026-03-02T10:34:22Z'::timestamptz),
('eb5313a9-ce47-5f69-8af8-9b50654a4c0d'::uuid, 16147, 6481, 'Academic journals 
1 Annually sanadkiba halmar 
2 Semiannually  sanadkiba laba mar 
3 Quarterly    3sedexdi bil mar 
4 bimonthly 2badi  bilba mar
5 monthly  bishiba mar', '2026-03-07T09:00:37Z'::timestamptz),
('7dbd635f-dc91-51e4-90c1-9ea43e97ebfa'::uuid, 16147, 6481, 'Types of journals
 1 multidisciplinary kuwo wax kaste ka hdlo 
2 field specific journals kuwo hal qeyb ku cayiman', '2026-03-07T09:10:58Z'::timestamptz),
('b349e003-9345-5df0-ab13-5e1f2e91f35d'::uuid, 16147, 6481, 'Apc Article publication charge 
A Open access journals  in aad lacgta adiga bixiso free u nqdo
b subscription journals   in dadku lacg bixiyan adiguna adan qadn 
c Hybrid journals in an labadina la idinka qado', '2026-03-07T09:16:04Z'::timestamptz),
('f879bdb1-0021-5a1a-be98-372514b7343a'::uuid, 16147, 11161, 'Imisa goor ayay daabacaadu dhacdaa', '2026-03-25T16:42:14Z'::timestamptz),
('96236ced-3c92-5138-9688-af780d24d9fa'::uuid, 16150, 6481, 'Impact factor marka la firinayo waxa laxisabiya
Labadi sano u dambeysay inta artical e lagu so qoray waxa laga dhiga hooseye
Inta la xigtana waa koreye
Hadi 50 lagu so qoro 25 la xigto labadi sano e udambeysay 
25/50', '2026-03-08T18:56:16Z'::timestamptz),
('3f7ace38-2825-530f-bc17-54d3140cfa38'::uuid, 16150, 11764, 'Impact factor is the division of the number of citations divided by the number of articles published in the last two years
The cite score is measured over four years, while the impact factor measures two years  
scupas uses as measuremet cite score 
science direct uses as measurement impact factor', '2026-03-23T19:22:26Z'::timestamptz),
('b92b4b54-3599-5b40-add8-278b0e60716e'::uuid, 16152, 11307, 'Aad baan U fahmay Ustaad sidda qurux badan aad u diyaarisaan waxaa tihiin academyca kaliya Research ka xoogga saaro ani ahaan master baan ahay waa meeshii ugu horaysay aan arkaayo oo lagu barto (( How to write An publish Articles )).', '2026-01-04T07:33:03Z'::timestamptz),
('46a99a28-1e14-5fe7-b7b3-d272c5e03fa4'::uuid, 16152, 6789, 'clear', '2026-06-17T08:55:26Z'::timestamptz),
('6f574d31-1f3f-52e7-8608-b2015741d85d'::uuid, 16165, 6481, 'Search strategy
1 BOOLEAN marka ad laba kala duwan radineyso qabka lo radiyo or and e t c
2 PHRASE SEARCH 
3 TRUNICATION  marka ad wax isku dhaw radineyso kalana qab duwan sida ''surgery,...
4 Wildcards waa marka ad erayo isku mida lakin pritish action iyo american kala ah.', '2026-03-08T19:37:05Z'::timestamptz),
('9b137900-b92b-5b05-a085-aebfc3659861'::uuid, 16166, 11764, 'sci hub is inteded to breack the supscription jounals, its not except the last two years', '2026-03-24T10:43:24Z'::timestamptz),
('ea08b12d-ff2d-5e4c-a555-a0ed463b74ab'::uuid, 16169, 6481, '1  helida journalska ku habon waxa ad bareyso
2 habka iyo naqshada u rabo journalka', '2026-03-25T08:20:15Z'::timestamptz),
('03ef974c-fbe3-5b38-a1cc-fb1206511f15'::uuid, 19117, 8458, 'wan fahmay in badan oo excell environmrnt. thank you lecture', '2025-12-28T05:13:19Z'::timestamptz),
('4cb77d65-2990-5676-903c-cf8e2e8bd6cb'::uuid, 19117, 11863, 'Perceived', '2026-06-08T08:13:24Z'::timestamptz),
('9b439c5e-42dc-5dfd-86ea-0a2f297acec3'::uuid, 19118, 11863, 'Perceived', '2026-06-08T08:13:53Z'::timestamptz),
('0b90c7b3-1ff8-524e-8ae5-029c6bdbd6d6'::uuid, 19119, 11863, 'Perceived', '2026-06-08T08:14:13Z'::timestamptz),
('7d3341e0-70d0-5684-9799-7bd68c637eee'::uuid, 19120, 11863, 'Perceived', '2026-06-08T08:14:45Z'::timestamptz),
('98f3d8e7-87a2-5cb2-9ea5-6916575c448c'::uuid, 19121, 11863, 'Perceived', '2026-06-08T08:15:10Z'::timestamptz),
('679cc9ab-7cb4-5aff-a353-308bf2a0afc5'::uuid, 19122, 11863, 'Perceived', '2026-06-08T08:15:39Z'::timestamptz),
('cdc28003-35a5-591c-a313-d46dd835284e'::uuid, 19123, 6600, 'Datada sidee ku helaa Ustad inan ku practice gareyo rabaa intee ka soo degsan', '2026-01-26T05:57:52Z'::timestamptz),
('3174b9b4-7fe7-5cda-876f-4c1d9ef11b97'::uuid, 19123, 11863, 'Perceived', '2026-06-08T08:16:05Z'::timestamptz),
('b3a1c8fa-8aca-5fb1-a68f-2f9db4bebba6'::uuid, 19124, 11863, 'Perceived', '2026-06-08T08:16:27Z'::timestamptz),
('5ba4c998-e99c-5ef0-b9f4-fa11333200d4'::uuid, 19125, 11863, 'Perceived', '2026-06-08T08:16:48Z'::timestamptz),
('b58e6657-716c-518c-bf4b-c246d3820d56'::uuid, 19126, 11863, 'Perceived', '2026-06-08T08:17:08Z'::timestamptz),
('0d4a9567-9f57-577f-b7de-a71b3a121cca'::uuid, 19128, 6481, 'dependent waa before and after la isku bar bar dhigo
Between Subjects 
indepedent waa laba grpup sida laba school compare
One way anova... between subjects', '2025-12-10T14:27:26Z'::timestamptz),
('96e97f8d-e3af-5fed-b8da-4bd2c9182b16'::uuid, 19128, 6481, 'correlation waxa ucabira xirirka kad dhexeyo degree laba koxod

Regration waxa u baraa ila inte isasamenayan 
Chi square waxa u cabiraa laba xogo la isbarbardhigayo category kal Data', '2025-12-10T14:33:28Z'::timestamptz),
('e06f04d4-a4c5-5455-b4f1-a5fb194f6ecc'::uuid, 19128, 11158, 'Wonderfu.', '2025-12-15T08:40:30Z'::timestamptz),
('2a02881e-0635-59f1-8bf4-c02d4e5bb372'::uuid, 19128, 11863, 'Perceived', '2026-06-15T06:25:14Z'::timestamptz),
('ecf7d4ac-b800-5088-a82b-86486b2c106b'::uuid, 19129, 11158, 'Great.', '2025-12-15T08:57:39Z'::timestamptz),
('35d9d7f7-1edb-5e73-a1fd-41a1d06e51ee'::uuid, 19129, 11863, 'Perceived', '2026-06-15T06:25:41Z'::timestamptz),
('4250776e-c5e7-5f83-b5ed-f1caf694cd21'::uuid, 19130, 11158, 'Wonderful.', '2025-12-15T09:04:57Z'::timestamptz),
('48d976f0-af68-5419-99ac-27e541fd3c94'::uuid, 19130, 11863, 'Perceived', '2026-06-15T06:26:32Z'::timestamptz),
('8f796882-a5b9-5306-a451-99c0c41a7256'::uuid, 19131, 11158, 'Great.', '2025-12-15T09:13:20Z'::timestamptz),
('ea0e8eda-12a7-5623-a5a8-a9985d696f5c'::uuid, 19131, 11863, 'Perceived', '2026-06-15T06:27:16Z'::timestamptz),
('2709d558-98e8-574d-a731-f18e9d2ca7ac'::uuid, 19132, 11158, 'Excellent', '2025-12-15T09:22:48Z'::timestamptz),
('bb854bd5-4f04-5c3e-8a11-564e026bb212'::uuid, 19132, 11863, 'Perceived', '2026-06-15T06:27:48Z'::timestamptz),
('09045eb1-9d5e-540d-8da7-b7f1135eb86e'::uuid, 19133, 11158, 'Good.', '2025-12-15T09:27:59Z'::timestamptz),
('480e898b-a612-5a59-868d-0ec3602abffd'::uuid, 19133, 11863, 'Perceived', '2026-06-15T06:28:10Z'::timestamptz),
('1f49a2e1-6ab7-5686-b2b5-3ac8a9b40037'::uuid, 19134, 11158, 'Well done. Ustad', '2025-12-15T09:31:05Z'::timestamptz),
('068e3473-5808-5dba-a924-8476911118a9'::uuid, 19134, 11863, 'Perceived', '2026-06-15T06:28:34Z'::timestamptz),
('9a2c1c46-a05d-502d-b7b4-a7123851eb77'::uuid, 19135, 11158, 'Good.', '2025-12-15T09:44:07Z'::timestamptz),
('686973d3-fac7-57ec-baac-0acdc416646f'::uuid, 19135, 11863, 'Perceived', '2026-06-15T06:29:38Z'::timestamptz),
('d6127542-b24a-5bc9-bfd8-5a18a4fd3997'::uuid, 19135, 11863, 'Perceived', '2026-06-15T06:29:51Z'::timestamptz),
('c85d0269-49aa-5017-b011-2a4150fcb14b'::uuid, 19136, 11158, 'Wonderfull. Thanks ustd', '2025-12-15T09:47:19Z'::timestamptz),
('6e444145-359a-57a3-9d3b-4debc5cc514b'::uuid, 19136, 11863, 'Perceived', '2026-06-15T06:30:11Z'::timestamptz),
('6f27cba2-61df-5eee-be38-a39cfd96faeb'::uuid, 19137, 11158, 'Great.', '2025-12-15T09:51:19Z'::timestamptz),
('69312f1f-bb48-50c3-8dc1-c7e8aed9a2fa'::uuid, 19137, 11863, 'Perceived', '2026-06-15T06:30:26Z'::timestamptz),
('fff523bf-3067-534d-9d3c-0cc1f2c1fd48'::uuid, 19138, 11158, 'Well undersood.', '2025-12-15T09:53:14Z'::timestamptz),
('8dab040c-370c-5143-b4ea-9bc8df035982'::uuid, 19138, 11863, 'Perceived', '2026-06-15T06:30:43Z'::timestamptz),
('d4546052-536e-571c-970a-4cb0a3e25eb7'::uuid, 19139, 11158, 'Wonderfull. Thanks.', '2025-12-15T10:03:34Z'::timestamptz),
('b512adc0-e09c-522b-95f8-5c9cdb81b899'::uuid, 19139, 11863, 'Percieved', '2026-06-15T06:31:11Z'::timestamptz),
('fe3ed240-f58a-56fb-9ba9-8d9c1212d304'::uuid, 19140, 11158, 'Good.', '2025-12-15T10:05:55Z'::timestamptz),
('dd3be432-f889-5580-b741-5fb62821a989'::uuid, 19140, 11863, 'Perceived', '2026-06-15T06:31:28Z'::timestamptz),
('b935ea74-4e39-5c6f-8fe0-243b392f6466'::uuid, 19141, 11158, 'Well done.', '2025-12-15T10:09:35Z'::timestamptz),
('a7654c07-d401-5465-9d79-e0592aabcaf7'::uuid, 19141, 11863, 'Perceived', '2026-06-15T06:31:58Z'::timestamptz),
('b3708d5b-97d4-5cd4-931e-a4ae3ef03979'::uuid, 19142, 11158, 'Wonderfull.', '2025-12-15T10:11:54Z'::timestamptz),
('09fd75a2-02fd-5d61-a67a-6e2becee4ab1'::uuid, 19142, 11863, 'Perceived', '2026-06-15T06:32:34Z'::timestamptz),
('4f9e66ef-9a61-536c-bfa6-fdd6beb78769'::uuid, 19143, 11158, 'Well understood.', '2025-12-15T10:22:06Z'::timestamptz),
('a17a4108-0b49-5675-96ad-1acbc178e773'::uuid, 19143, 11863, 'Perceived', '2026-06-15T06:32:52Z'::timestamptz),
('473c38d0-9f04-53ef-b04e-b121eaeb5224'::uuid, 19144, 11158, 'Well done.', '2025-12-15T10:30:25Z'::timestamptz),
('abb29d09-3720-5e31-96b1-2def169f04a9'::uuid, 19144, 11863, 'Perceived', '2026-06-15T06:33:13Z'::timestamptz),
('1e679416-1d89-5397-bd81-5e933baad64c'::uuid, 19152, 10708, 'Spss', '2025-10-25T14:11:00Z'::timestamptz),
('c268aad9-71f2-58ba-bbd4-a1d2fa24c1d4'::uuid, 19152, 11158, 'very good', '2025-12-09T12:35:18Z'::timestamptz),
('44ae4d31-961f-57f7-aae1-bb5db4bca0cf'::uuid, 19152, 11711, 'i completed', '2026-03-23T16:09:04Z'::timestamptz),
('251d0e1b-9a66-5ae7-851f-ff73f71f3e4f'::uuid, 19153, 11106, 'Variable view = qeeb su''aalaha laga sow xareyo .
Date view= qeebta jawabaha laga sow xareyo.
View - toolbars - date view 
Menu editor - waxyaba soo muqnayo waxyaabaha soo muqanenin', '2025-11-12T03:34:45Z'::timestamptz),
('996125c8-64a6-5cc1-96bc-ce800bd3424a'::uuid, 19153, 11713, 'Igubdhxb', '2026-07-28T15:27:00Z'::timestamptz),
('43841f2f-7abf-58e5-8384-941da7aaba73'::uuid, 19154, 11796, 'Well Done', '2026-03-10T11:43:21Z'::timestamptz),
('3d1fb970-85aa-5364-957f-aab4604b2af0'::uuid, 19156, 11275, 'if skewness morethan 1 is right or positive skewness
if skewness lessthan 1 and does not reach 0.5 is lefft  skewness
if lessthan 0.5 is asymetric', '2025-10-30T19:00:05Z'::timestamptz),
('75c3e5c2-a385-5ed3-9e74-1ff28902181a'::uuid, 19156, 11275, '(realibility)
scale
realibility', '2025-10-30T19:03:06Z'::timestamptz),
('2f3d6e48-c2d7-5c4f-91dc-e18443d339ea'::uuid, 19156, 11796, 'Skewness Muhiimadda uu leeyahay maxay tahay?', '2026-03-11T13:12:21Z'::timestamptz),
('e0f7ec04-0e6b-5c4a-a3bd-06c1a67e4465'::uuid, 19156, 11796, 'Std. Error meesha ugu yar oo aan la aqbali karin waa numbarkee?', '2026-03-11T13:14:09Z'::timestamptz),
('a8d5a997-b508-5981-b7fd-87c6cc47d006'::uuid, 19156, 11796, 'Sidoo kale, hadii ay 0.5 ka yaraato data-da la iskuma halayn karo sidaas ayaa ula jeedaa sax?', '2026-03-11T13:15:55Z'::timestamptz),
('9eddc5e9-4e93-5d57-a52e-4dab368b743c'::uuid, 19159, 11796, 'Well done thanks', '2026-03-13T03:22:31Z'::timestamptz),
('03037682-1fdf-541d-b1f0-4952cc8bb900'::uuid, 19160, 10736, 'Shart', '2025-12-12T13:06:14Z'::timestamptz),
('43fd76f6-933d-5aca-a996-5d576484b7b6'::uuid, 19162, 10708, 'Anova waa marka la combaregareynayo labo test iyo wixii ka badan', '2025-11-02T09:31:51Z'::timestamptz),
('e8a73003-3b04-5a13-8b04-0a6b41ae5ac9'::uuid, 19162, 11796, 'Alpha hadii ay &lt;0.05 waa reject
Marka ay 0.01 noqoto maxaa u dhahday waa la qaadanaa warkan waa ku wareeray ustaadow.', '2026-03-29T11:18:19Z'::timestamptz),
('ba688bcc-f1bb-5e8f-b09b-48bd136e4a75'::uuid, 19162, 11910, 'Annova is used when sample groups more than two groups.', '2026-05-29T16:13:28Z'::timestamptz),
('4650628f-4e7f-5baf-b85b-4c33fbec7320'::uuid, 19189, 10709, 'Data sets minitab', '2025-12-22T06:38:29Z'::timestamptz),
('aca461c1-c23c-5543-aa14-9d8837763261'::uuid, 19223, 11894, 'waa fahmay', '2026-05-20T08:58:57Z'::timestamptz),
('fe2b5c82-990e-599d-991f-b952833cd734'::uuid, 19224, 8443, 'I understood well', '2026-01-04T16:40:46Z'::timestamptz),
('29803207-5c29-5628-8184-29d0282fda69'::uuid, 19228, 6688, 'Asc ustaadii document-gan muxuu ku saabsanyahay sideense u isticmaali karaa?', '2025-10-28T06:17:30Z'::timestamptz),
('79884589-5b99-584e-97a1-465c30e8d67c'::uuid, 19234, 11172, 'Null hypothesis it always concerns the population mean 
Dependent and indepent sample test are comparin btween two gruops
Anova ; comparing more than two gruops or test
regression and correlation is nomeric to nomeric or Category to category.
Regression indacates casulaties.
Chi square is cocenrn comapre categoricsl data', '2026-10-31T05:21:09Z'::timestamptz),
('783c20a4-f587-54c5-bc31-c328cea1c65f'::uuid, 19236, 10058, 'That is well noted ,thanks ustaad', '2025-11-02T03:26:09Z'::timestamptz),
('1248e6bf-df7e-537c-a92d-730cf1e302cc'::uuid, 19251, 11158, 'Very good. Thanks teacher.', '2026-02-02T09:25:18Z'::timestamptz),
('d98313d5-90a9-55b3-96e3-f005975bc0e2'::uuid, 22479, 6845, 'Waan fahamy', '2026-05-09T12:12:28Z'::timestamptz),
('20edcf24-5553-50e8-8bfc-2fdc8de2d706'::uuid, 22493, 6845, 'Done', '2026-04-30T07:51:51Z'::timestamptz),
('a4b0fdfc-534e-5dac-abe5-bb534d0f649f'::uuid, 22847, 12669, 'Asc ustad inad nabad qabto rajeyna qeybtan ciwaanka cusub waan abuuray balse markan passwerd ka geliyo wu issa so celina passwerdka aan aniga labtopka ku xertay', '2026-10-08T12:28:51Z'::timestamptz),
('6679c89e-82da-5b65-9f16-371f66e1cc6a'::uuid, 22890, 11297, 'office themeska officekeyga ma sheegaayo markaan raacay tilmaamahaada ustaad 
 please meeshaas clirify ama meel kale ka so gal', '2025-11-03T08:58:14Z'::timestamptz),
('5b20a2e4-7a64-58c6-b884-2791f36358dd'::uuid, 22893, 12669, 'Qoraalkaba iima qorna sawirada sida loso giliyana ma aqaan adine waxbaad iska copy copy dhaheysa meel aan macalinka kala xariirana wa heli la''ahay', '2026-10-13T18:22:18Z'::timestamptz),
('ab0338aa-d1d4-5cda-b2d0-b3e34c3ceb47'::uuid, 23028, 10710, 'excel inter face =markaa excelka soo gashid warqada aa arkeesidaa ladhahaa 
Quick Access Toolba, Tabs (like Home, Insert, Formulas), Dialog Box Launcher , A Group , .
A Command Button executes a specific command, such as "Merge & Center" called ribbon
home tap, insert tap all same
file tapka waxa kudhex jiro waxaa loyaqaana back stage view', '2025-11-27T20:15:15Z'::timestamptz),
('5001ca4f-a810-5afd-bfe4-9ac0b585b114'::uuid, 23028, 9761, 'Spreadahewt program kuu ogolaanaya inaad xogta organize garaysid, analayze garaysid. Excel sidoo kale onvoice ayaa lagu diyaariyaa.', '2026-06-28T09:43:16Z'::timestamptz),
('8e09628e-6a00-5d81-bd05-44a7d36aab2a'::uuid, 23028, 9761, 'Excel interface: shaashadda bar bilowga ah.
Blank sheet.
Ribbon,Tabs,commands group,commands.
Quick access toolbar.
Backstage view.
Show robbon .
Sheets (new sheets,rename sheets)
Layout view (Normal, Page layout, page break view)', '2026-06-28T09:51:00Z'::timestamptz),
('9ab0ef2b-74cd-5dc3-8ad1-5ca6a4e54e1b'::uuid, 23029, 10985, 'Thanks my teacher', '2025-11-25T08:46:41Z'::timestamptz),
('4b6d666a-bf2e-5a1e-a07f-57af3e5f7ace'::uuid, 23029, 10710, 'range cells waa dhowrka cell aad isla highlight gareesay kadibna isku kaa raacay 
saa cell range usameesid inta cell aa rabtid highlight garee kadiba bottom borderka taabo kadib all borders taabo.
CELL-TO-CELL cellska waxaa ugu kala gudbi kartaa adoo adeegsanaayo TAB ama ARROWSKA KEYBOARDKA KUYAALO.
CELL CONTENT TIGA WAXAA KU DELETE KARTAA INAA TAABATO  oo kor tagtid kadibna aa DELETE     marakaa DELETE dhahdo cellkoo dhanaa tirtirmaayo AMA CLEAR(eraser) aad dhahdo kaliya content gii aa tirtirmaaayo
BACKSAPACE = laftirkiisa waa ku tiri kartaa

DRAG AND DROP waxaa loo sameeyaa in cellka borderkiisa aa arrowga kutaabato ilaa ay calaamada xidigta ah ay kaaga soo bexeeso kadibna soo qaad meeshaa rabtidna dhigo.', '2025-11-30T03:31:15Z'::timestamptz),
('2e0b0204-5d20-5e81-b3fd-0e00af4ab7c5'::uuid, 23029, 10710, 'CELL BASICS 
1) sida hal CELL loo doorto 
2)sida dhowrka CELL loo doorto oo loyaqaano RANGE CELLS
3) sida content loo soogu soo daro cellka iyo sida looga tirtiro
4) sida loo COPY IYO PASTE loogu sameeyo
5) sida CUT loo sameeyo CTRL+X
6) DRAG and DROP', '2025-11-30T04:55:08Z'::timestamptz),
('c7bd0a60-fdcc-50c8-94d9-c970c6ef265f'::uuid, 23029, 9761, 'Cells & Sheets:-
Cell waa barta ay ku kulmaan row & colunm.
[ ] Cell.
Cell range : waa marka la wada doorto dhowr cell sida: A1 - B3 .
Cell border: in xayndaab loo sameeyo cells aad adeegsanayso.', '2026-06-28T09:58:25Z'::timestamptz),
('68ccfea9-8cb3-59b0-a62f-08244a4b0c58'::uuid, 23029, 9761, 'Cell contents: Waa xogta cellka kudhex qoran.
Tusaale: 

1. A
   [ALI]

Ali oo ku qoran A 1 waa fell content, meesha uu kuqoranyahay ee A1 waa cell.
How to clear cell contents: 
1: Select contents and make clear or delete .

Delete cell: 
Waxaa masaxmaya cell ka oo dhan, cellka ku xiga contentska kuqoran ayaana booskiisa gelaya.

Copy & paste contents.
Select rhe contents and oress CTRL + C
CTRL + V = Paste.
Or select contents and press roght click > copy.
Cut .
Drag & Drop.', '2026-06-28T10:10:37Z'::timestamptz),
('c2b42a25-5cfd-5c82-80f7-34c8ef2a5768'::uuid, 23030, 10710, 'how to modifying (change ) cells, columns ?
sidee loo badalaaa
waxaa ladhahaa modifying raw and columns markii rawga ama columnska laweeneenaayo oo aa jiijideesid.

outfit: qoraalkii sida cellka loola faceeyo waxaa loola faceeya qeeybata kore ee columnska inaa tagto DOUBLE CLIK AA DHAHDO KADIB
SIDEE RAW IYO COLUMN CUSUB LOOGA SOO DARAA
WAXA ugu soo daresa adoo meesha aarabto rawga ama columnka kadanbeeyo adoo calaamadeenaayo oo higlight ka kor kasoo saraayo kadibna right click dheh kadib insert taabo saas waxaa kugu soo darsamaayo raw ama column cusub
FORMATTING CELL waxaa ladhaha markii cell content ga aa qurqurxineesid farta wax kabadaleesid ama colorkeeda ama bold kadhigesid ETC...', '2025-12-16T15:09:08Z'::timestamptz),
('f2259133-cf7e-5d15-9f4e-251bb775be74'::uuid, 23030, 9761, 'Weynaynta rowga.', '2026-06-28T10:38:03Z'::timestamptz),
('2289aa12-8a65-5aae-9ab1-0db6afdfc154'::uuid, 23030, 9761, 'Delete & hide colunm.
Formatting cell: bold,italic,underline ,font change, font size modifying & highlight cell.', '2026-06-28T10:43:45Z'::timestamptz),
('8d4b46f4-1784-5f19-ae18-25fac91f9b39'::uuid, 23031, 10710, 'METHAATICAL  OPRETION 
waa ku dar kajar kudhufo uqeebi
CELL ADDRESS E.G B12
MARWALBA OO EXCELKA Wax kaxisaabineeso waa inaa =sing kow qortaa', '2025-12-17T07:13:23Z'::timestamptz),
('a671a6c0-fc22-5588-8564-ff8a951ebdeb'::uuid, 23031, 9761, 'Click.method: =A1 + B3 = 400', '2026-06-28T10:45:49Z'::timestamptz),
('6f16511e-68e3-568f-942f-b65525461244'::uuid, 23033, 10985, 'Thank my teacher', '2025-10-27T12:02:38Z'::timestamptz),
('b24b9609-7d46-5fda-bb49-9b8714cfa43f'::uuid, 24681, 11547, 'Ustaad mahadsanid', '2026-01-15T13:46:18Z'::timestamptz),
('14f15896-e55b-5874-b90d-513dfba23b51'::uuid, 24687, 11074, 'M.a', '2025-10-25T12:52:16Z'::timestamptz),
('c796b5b3-0064-5c5c-b2a4-1d30aea5ec15'::uuid, 24698, 7142, 'Brother in law 
Seedi Soo ma naqan karo', '2025-12-25T10:48:07Z'::timestamptz),
('436a1af0-8e1a-53a7-9701-4bb31b345121'::uuid, 25456, 11513, 'thank u teacher', '2026-01-20T08:59:03Z'::timestamptz),
('a2226091-0eb3-5adc-9413-c2f355a49500'::uuid, 25457, 11513, 'eng apdirisaq', '2026-01-20T10:23:09Z'::timestamptz),
('4b833276-0690-513d-87d2-aac4929d8b15'::uuid, 25459, 11513, 'txn ustaadi', '2026-01-20T10:48:07Z'::timestamptz),
('9e893eb5-ac80-5664-84f7-5f7e89752505'::uuid, 25460, 11513, 'ustaadi', '2026-01-20T12:00:07Z'::timestamptz),
('c1627524-e39e-58bb-bd62-6588348557f9'::uuid, 25467, 11513, 'thanks teacher', '2026-01-25T10:57:19Z'::timestamptz),
('f63d5d6b-3487-5dc7-a592-3b65099b4ab6'::uuid, 25469, 12635, 'm.a adban ufahmay sharaadu waa mid wanagsan mahadsanidin bahda laambad e-learning platform', '2026-10-20T18:25:21Z'::timestamptz),
('4fad23fb-f77c-543a-b6f6-6c31a7f842ef'::uuid, 25612, 11547, 'M.a wax badan ka faaida cashirada', '2026-02-18T05:17:27Z'::timestamptz),
('fbcc7671-1cec-57b1-9c2d-37fc9e038133'::uuid, 26421, 11123, 'First person 
Second person 
Third person', '2025-11-19T04:07:33Z'::timestamptz),
('00316d83-6841-5de0-a4b9-edb73fd51d25'::uuid, 26430, 7047, 'i have a lovely best mom
i hope to be good in English', '2025-12-07T15:59:03Z'::timestamptz),
('4a5c02e5-9b25-59eb-96b2-a4f702c263a9'::uuid, 27711, 11621, '6/02/2026
Memorable day', '2026-02-06T05:36:26Z'::timestamptz),
('4327e2a1-59bd-5b29-b3df-5326b746c667'::uuid, 27711, 12622, 'Waa gahmay', '2026-10-05T15:42:55Z'::timestamptz),
('b336e8fc-f6ba-5c03-abca-b31d9ce9a0ed'::uuid, 27712, 11621, 'Book one  lesson 
Book two exercises 
Get these two and printe them', '2026-02-06T05:44:40Z'::timestamptz),
('aef1fb9f-a827-5514-a96c-b77fa5bb5dca'::uuid, 27712, 12622, 'Ok', '2026-10-05T15:47:30Z'::timestamptz),
('9be5c8ce-cd26-56c6-b7cd-62b1dc7e5dd4'::uuid, 28201, 8632, 'asc macalin waxaan ubaahanahy caawin markaan dowload gareeyey application ka wuu ii crack gareysmi waayey marwalbo wuu isa soo celinaa', '2025-11-30T03:12:35Z'::timestamptz),
('51514877-ebd6-5b4c-b991-463ce0a7cac8'::uuid, 28201, 11435, 'm', '2026-03-29T05:26:56Z'::timestamptz),
('d65a52ef-8f7f-5e27-a2ba-8c100fe56687'::uuid, 28216, 9176, 'asc ustadow wan fahmay lkn sual haddii background madow yhy ama png aheyn ayada maxaa xal ah ustadow', '2026-04-06T05:04:43Z'::timestamptz),
('565b1258-cc83-53ce-a24e-5676ad024976'::uuid, 28380, 11945, 'M.a very nice lecture', '2026-05-12T19:27:23Z'::timestamptz),
('ed59246a-6862-54a7-8893-87c121cba02e'::uuid, 28381, 11945, 'Wow amazing', '2026-05-12T19:29:42Z'::timestamptz),
('479f7143-2ad2-59d7-83d1-298aad8fe049'::uuid, 28384, 11945, 'M.a weeye very nice secrion thank you', '2026-05-13T03:45:44Z'::timestamptz),
('02624a7a-11b1-5166-85c2-32a8f9113bd9'::uuid, 28387, 11945, 'M.a amazing explanation and useful note', '2026-05-13T15:50:03Z'::timestamptz),
('be9619e1-9d3e-53c5-b694-54767a47c0b4'::uuid, 28388, 11945, 'Very nice', '2026-05-13T16:24:44Z'::timestamptz),
('9b4d4b76-22c6-54f3-9af8-5878ae433b32'::uuid, 28389, 11945, 'M.a very nice section👍', '2026-05-13T17:35:22Z'::timestamptz),
('b1033e42-5c85-546f-9112-7c6408ff3477'::uuid, 28391, 11945, 'M.a waa cashar yar oo nuxur wayn leh', '2026-05-14T03:40:38Z'::timestamptz),
('d05ef7eb-3d5c-5805-9e00-504df886db4c'::uuid, 28392, 11945, 'Waa cashar aad muhiim u ah dad badana aysan  fahansanay', '2026-05-14T14:39:46Z'::timestamptz),
('4a8fb306-e07e-5cd3-a386-8be81a33291c'::uuid, 28407, 11429, 'Salamullah Ustad. Waad Mahadsan tahay sida juhdiga & waqtigaga qiimaha badan aad inoogu hurtay. Halmid ayaan qabaa in aad inalla wadaagto Sample Report Document site -ka wada adeegsadan si aan fahan guud aan Kaga helno.', '2025-12-30T09:18:37Z'::timestamptz),
('2302b990-bcd3-51f6-bdbc-48d95ec0bbd9'::uuid, 31779, 12739, 'M.a teacher jazkalah khayran', '2026-10-12T15:00:40Z'::timestamptz),
('1000dd9f-8055-5a96-8a93-8e588a2cff82'::uuid, 31781, 12485, 'Dhameeyay', '2026-09-14T03:20:42Z'::timestamptz),
('4207b73e-5000-5875-8c03-377035bb1c2f'::uuid, 31782, 12485, 'Waa dhameeyey', '2026-09-26T18:47:09Z'::timestamptz),
('de64fe52-fbe3-5390-b487-20a00593547e'::uuid, 31784, 5093, '1', '2026-10-13T15:31:27Z'::timestamptz),
('21549f16-9e49-5f12-b99a-f1cb8b959de5'::uuid, 31806, 11200, 'distinct is unique', '2026-02-14T07:36:04Z'::timestamptz),
('a7d3836a-fc90-5eba-b2ce-3bb8718ddba7'::uuid, 32841, 6743, 'this lesson is so very usefull', '2026-01-11T12:12:01Z'::timestamptz),
('c1bda6e1-a3f4-5415-a42e-0e7ad3bd1dba'::uuid, 32841, 12128, 'Allah swt Ha inoo fududeeyo safarkaaan cusub runtiiii 

Allah ha inooo fududeeyo aaamiiin', '2026-08-01T18:44:07Z'::timestamptz),
('081c8a6c-a1e4-54c8-a3e6-9c6c04e94069'::uuid, 32870, 8989, 'The Power BI course was very informative and practical. It provided a clear understanding of data analysis, visualization, and dashboard creation. The practical exercises made it easier to understand the concepts and apply them in real situations. Overall, the course was useful, engaging, and helped improve my confidence and skills in using Power BI.', '2026-08-15T13:53:52Z'::timestamptz),
('6802c522-b457-54b8-985a-0e8d944242b2'::uuid, 33422, 11122, '#ARIMA Modle waxay la falgasha stationary data waxa laga soo hubiya Autocorrelation 
#Exponential waxay la falgasha trading seasonality iyo non -stationary', '2026-03-09T13:50:44Z'::timestamptz),
('5af96f5c-dbc0-5e18-a8d1-a77142f1568b'::uuid, 34265, 8989, 'I would like to sincerely thank my teacher for the excellent guidance and support throughout this short course on Google Forms. The course was well organized, practical, and very informative, helping me to gain hands-on skills in designing questionnaires, collecting data, and managing responses efficiently. The explanations were clear, and the practical examples made the learning process easy and enjoyable. This course has greatly improved my data collection skills and will be very useful for my academic and research work. Thank you once again for your dedication and valuable effort.', '2026-01-10T16:17:25Z'::timestamptz),
('d3a0505f-04b3-5b98-9b95-fdf3aa7433f1'::uuid, 34575, 8989, 'I would like to sincerely thank my teacher for the excellent guidance and support throughout the Advanced KoboToolbox and ODK for Mobile Data Collection course. The course was very practical, well-structured, and highly relevant to real-world data collection and research activities. I gained valuable skills in designing questionnaires, deploying forms, and managing mobile data efficiently. I truly appreciate the effort and dedication of the instructor in making the learning experience engaging and meaningful.', '2026-01-14T14:59:32Z'::timestamptz),
('2b7639ac-c380-5586-b164-ec05a66ae6ad'::uuid, 35376, 11613, '1: a lot of vocation
2: lating for every time
3: lack of good communication
4: lack of confidentiality
5:', '2026-08-05T07:18:23Z'::timestamptz),
('f8452e3e-2c8b-582b-ba6f-246a37c2b71d'::uuid, 35376, 11496, 'Today''s HRM challanges include: getting the right people , right skills , motivation, perfomance and technology', '2026-09-27T08:55:56Z'::timestamptz),
('0029c079-d3eb-5ac1-a352-134fc4cb7414'::uuid, 35471, 6698, 'Patience, resilience, and endurance have shaped my soul, Alhamdulillah. Through them, I have gained valuable lessons and knowledge that I was once missing.', '2026-08-13T07:03:41Z'::timestamptz),
('6aeef85d-de64-5461-9921-38b006ba3844'::uuid, 35588, 8839, 'Waan dhameeyay', '2025-12-10T07:47:30Z'::timestamptz),
('455da640-8ae0-5ed6-b327-23cfd069031a'::uuid, 35588, 9785, 'OM: refers to the process of planning, organizing, coordinating and controlling. 
Scope of OM 
1. managing administrative process 
2. overseeing office layout 
3. supervising clerical and support staff 
4. Ensuring data accuracy', '2026-01-01T17:24:34Z'::timestamptz),
('99fc4a99-7c17-56ab-83a2-d933a16d97da'::uuid, 35588, 12039, 'Planning organizing coordinating and controlling .
 Both human and material resources to ensure both internal and operations

The scope :', '2026-06-18T16:55:27Z'::timestamptz),
('c9966b3f-7573-5c82-925a-23129c7784c9'::uuid, 35592, 11491, 'office manegers 
  1= planer 
   2= organizer 
  3= leader 
  4= condinater 
  5=controller', '2026-01-06T13:58:25Z'::timestamptz),
('66461de7-f860-5611-8e8d-2a08e8f5a966'::uuid, 35604, 12337, 'Office automation 
Entering data', '2026-08-19T08:06:34Z'::timestamptz),
('25c8653e-e24c-5935-af53-53a17079c7a8'::uuid, 35605, 10762, 'Qalab tayo leh waxay qabanayaan shaqo tayo leh ...', '2026-06-22T12:05:08Z'::timestamptz),
('f139fe68-8b66-54d3-a74a-aec229c645a7'::uuid, 35605, 12337, 'Shaqoyinka manuals waxa qaabanayo (machine) wxena fududesa qarashdka io waqtiga 
Faaidoyinka uu leeyahy 
Shaqada deg deg ayu u qabana and 
faster
Qaladad yar io saving time 
Wexe ka dhigta businesseska sucesful', '2026-08-23T12:14:08Z'::timestamptz),
('61b306b2-96bc-5720-9b3a-5beec47a0e23'::uuid, 35606, 10762, 'Laakiin mashiinada cilladahooda ma badna miyaa ?', '2026-06-28T12:09:30Z'::timestamptz),
('2189e291-d14d-59a6-a228-7073cfe5e8a8'::uuid, 35607, 12337, 'Factors of selecting qalabka xafiska u bahanyahay 
Campanyga waa in doorta machine shaqo badan qaban karo 
Wuxu yareya services ka la qabanayo', '2026-08-23T12:29:25Z'::timestamptz),
('7a3c5a2b-4571-53e5-8f0e-b2916c91102b'::uuid, 35608, 12337, 'Types of office machine 
Computers multi task ayu qaban kara 
In xogta la ilaaliyo 
Photocopy in lasameyo wuxu dub uso saaraa the same document', '2026-08-23T12:34:48Z'::timestamptz),
('1524cea9-1e03-5557-a23d-8b242a67969e'::uuid, 35609, 12337, 'Office layout xafiska guduhisa sidu u yaalo io mesha miiska ii kursiga mesha la dhigayo io qofka meesha ka shaqeynayo 
Layout wuxu xaqijinka 
Inu arko qofka qaabka shaqada u socdo oo smooth ah ( aan dhib badanen) io inu daremo xafiis muhiim ah', '2026-08-23T13:54:02Z'::timestamptz),
('8f2cdf36-f41f-554f-a222-14ef5d1224e9'::uuid, 35610, 12337, 'Locationka inu u dhowyahay melaha customerka ku badanyahy io melaha companyga wax ka qaato si travelka u 
yaraado xafiska inu meel amni yahay 
Wa inu meell faldambiyed ahyn 
Meesha uu ku yaalo xafiiska sharciyadisa wa inu u hogaansanhy io wxybha meeshas looga dhawanayo inu ilaaliyo 
Sameynta meesha xafiska ku yalo 
Wa inu ahada mid u fudud customerka aadistisa 
Xafiska mesha uu ku yalo wa inu ka dhowyahay gaadid', '2026-08-23T14:59:49Z'::timestamptz),
('a23e8a69-a6ae-5f38-8633-d9da99a3d1cd'::uuid, 35611, 12337, 'Muqalka uu xafiska yelanayo 
Wa in xafiska sidu u egyhy io shaqada uu qabanyo ay isla egyhn 
Farnitureska inay yhn mid qofka imanaya inu ku raaxeysto 
Goobta wa inay ahata meel teamka ku shaqeyn karaan ciriri uu ahanin 
Natural light in la isticmalo 
Muqalka xafiska yelanayo wa inu badnan u ahada dadka ka shaqeynaya io dadka imanaya 
Factors qaabka shaqada 
Noca shaqada ayay ku xiranthy 
Muqalka xafiska Wu inu caawiyo qaabka shaqada usocoto', '2026-08-23T15:23:32Z'::timestamptz),
('970eb0f2-742b-57a0-a194-c020e26eec20'::uuid, 35612, 12337, 'Office safety and health 
Objectiveska ay ledhy 
Dadka ka shaqeynaya xafiska wa in la baraa dhibatoyinka ka dhaca gobaha shaqada 
Dadka mesha ka shaqeynaya wa in la bara sidey uga hortagi lahayen dhibatoyinka dhici kara', '2026-08-23T15:39:53Z'::timestamptz),
('6f502fe1-cc58-573d-a250-fb4843e5b2fb'::uuid, 35613, 12337, 'Work place hazard: wax walbo halis cfmd ah 
Dadka ka shaqeya wa in la bara waxa ka dhalan kara 
Types of workplace hazard :
In lightka aad u liito
Qofka marku cabaar shaqeyo waxyar break ayu u bahanyhy
In shaqalaha la baro first aid 
In loo hogansamo sharciga ilalinta cfmdka shaqalaha', '2026-08-23T15:44:47Z'::timestamptz),
('1cbbee5a-2cae-5308-b9bb-6b74a5db5934'::uuid, 35614, 12337, 'Tusaloyin la xirira bedqabka qofka:
In la dejiyo qoralo cadeynayo bedqabka qofka io mesha uu ka helayo first aidka 
In qofka shaqalaha mesha uu ku shaqeynayo wxybaha la isticmalyo ay nadiif yihiin
In la siiyo shaqalaha mental support 
In dib loo dayactiro agabaka xafiska lagu isticmlayo si looga hortago ciladaha', '2026-08-24T08:32:37Z'::timestamptz),
('2ae6a038-ac31-5fb7-ac70-97850a5e2feb'::uuid, 35617, 12337, 'Time and task management:
Waa process loo sameynayo qorsheyn habeyn sida loo qondeyay waqtiga io siday u qabsomen shaqada io sida loo xaqiijiyo ahdaafta dagsaned', '2026-08-30T06:30:47Z'::timestamptz),
('c39def5c-1cfa-5942-8f82-8c654e699d72'::uuid, 35618, 12337, 'Principles of time and task management:
In mudnanta shqqada lakala hormariyo 
Shaqoyinka muhimada gaarka leh in waqtigoda la siiyo 
Plan in la sameyo 
Leadreka inu teams amino 
Fallacy dagsan wa inu bilow io dhamad leeyahay
In la qiimeyo shaqada qaabka loo qabanayay', '2026-08-30T06:35:08Z'::timestamptz),
('0a94a00a-d98d-5585-bd11-d1f5ce1830b1'::uuid, 35619, 12337, 'Tools for task and time management:
Do list aya sameynysa waxad ku sameynaysa jadwalka ugu talagashy waqtiga 
Applicationo inaa isticmasho 
Eisenshowr waxa lo isticmala qaabke ukala mudanthy hady dag dag thy io hadi kle', '2026-08-30T06:43:11Z'::timestamptz),
('d120908c-7f83-5493-be24-49eef934ff57'::uuid, 35620, 12337, 'Strategie: 
Shaqa walba in shqo laga sii abuuro taso ka cawinysa ina shaqada kuu qabsomto 2 minutes rule: in uu horay ka qabto shaqada qofka
Sii diyaarso qorshe shaqoyinka kale ku qabsan lhyd', '2026-08-30T06:47:11Z'::timestamptz),
('69796194-43bf-5d82-8a1a-798dce2377ab'::uuid, 35621, 12337, 'In la dejiyo hadad cad actual standards oo laga rabo ine qabtan 
Ahdafta weyn qeyb qeyb usii Kala qeybi 
In update joogto ah la sameyo 
In kulan asbucle ah la sameyo 
In teamka soo gudbiyan wax wlba oo update ah 
Ii inay soo gudbiyen caqabadaha u diidaya ine shaqada qabtan 
Wa in qof walba la qineyo qofka wuxu ku fcnyhy io wxi kle 
Shaqada wa inu ahada mid ku dhisan fair uu mid culus ahan 
Waqtiga io shaqda wa inay isu dheelitirnadan', '2026-08-30T06:55:12Z'::timestamptz),
('19f5e3d5-adc3-549f-a2c6-be6da21814bf'::uuid, 35622, 12337, 'Maintenance work balance: 
Set boundaries 
Define work hours 
Avoid checking emails during work 
In shaqoyinka jadwal loo sameeyo laguna dhaqaqo 
Qofka mrku breakga qadanayo wa inu shaqada chapterkeda iska xiraa', '2026-08-31T11:33:38Z'::timestamptz),
('69cc38c5-4a2e-5ac8-a35d-d30c0fbe9c8c'::uuid, 35623, 12337, 'Measuring and improving time management:
Shaqada in waqti loo sameyo xilagay dhamanyso io xiligy bilabaneso alarm loo isticmalo 
Qofka wuxu qiimeyna wax soo  saarkisa 
Qofka mar wlaba time management cusub ayu barana 
Qofka wa inu furanyhy mar walba inu tijabiyo strategy cusub ayu
Qofka inu la socdo mrwlba toolska cusub oo waqtiga lash maareeyo', '2026-08-31T11:39:36Z'::timestamptz),
('7f75ff56-d1b6-5a32-897f-70726d356c32'::uuid, 35624, 12337, 'Receptionist key responsibility 
Waa inay dadka soo dhaweyan salan diiran 
Waxay hagan meshay usocden 
Callka malinlaha iyaga ka jawabaya io emailada io hadu qofka Xarunta imado 
Wa dadka balamaha qabto waxay cancel gareyan had loo baahdo 
Waxay bixiyan cawimad io warqadihiwayy bixiyan 
Waa dad aminga io protocolka qaabilsan
Wa isku xiraha xafiska waxy manage gareyan wxybha xafiska looga baahanyhy hadi si qaldan loo isticmalyo io hadii kale', '2026-08-31T11:47:21Z'::timestamptz),
('ebea6c74-e89d-58ba-8e0c-e9be2620775d'::uuid, 35625, 12337, 'Customer service:
Importance: 
Good customer service wuxu keena inu customerka soo laalaabto 
In hadal heyn uu yeesho companyga io sumcad 
Types: in toos adega loogu qabto io auto mesha joogin loo shaqeeyo 
Tools: macmilka in dabagal lgu sameyo waxa uu doorbidayo', '2026-09-02T11:25:21Z'::timestamptz),
('8262b49d-6951-5e8a-ad58-9ab68d98e13c'::uuid, 35626, 9952, 'Visitor logs  and reporting', '2026-01-28T07:23:06Z'::timestamptz),
('62356f2b-389d-5f54-9832-c49634fbd36f'::uuid, 35626, 12337, 'Visitor management:
Dadka in diwangelin hordhac in lo sameyo', '2026-09-02T11:36:02Z'::timestamptz),
('e7782093-4bcb-55dd-90c1-fce417ce6c3e'::uuid, 35627, 12337, 'In cabashada customerka laga jawabo wexe keenta qanaco customerka ah 
Mrka tabashda dhagysto ha isku dayin inad companygaga xigsato wa ina empthy usameysa Cali cabashada sida ugu dhaqsiyaha badan', '2026-09-02T11:41:05Z'::timestamptz),
('6ff8ee06-98a0-58ea-b6c1-15436b626b4e'::uuid, 35628, 12337, 'Leadership and management:
Wa processes lagu haagayo group ama shaqsi si loo hormariyo xirfada aqonta wxqbdka teamka qabsanayan', '2026-09-02T11:51:27Z'::timestamptz),
('aa62b96a-f4d0-534e-a931-cf44bf0c2047'::uuid, 35629, 12337, 'Elements:
Nooca hogamin uu qofka leeyhy', '2026-09-02T11:55:41Z'::timestamptz),
('720f01d8-529f-5f4e-8af9-31a81d836703'::uuid, 35635, 12337, 'Secretary wa professional inu qabto shaqoyinka maamul io caawiye to individual inu noqdo 
Inu xogta manage gareyo inu keep gareyo xogta,meetingnada isago isticmlaya alarmiyada', '2026-09-02T12:24:34Z'::timestamptz),
('4c1bd240-dddd-51e0-8603-ca3039d2b9dc'::uuid, 36147, 10762, 'Mahadsanid', '2025-12-28T22:28:38Z'::timestamptz),
('719beb85-843c-56e6-b1b3-30b936f420d1'::uuid, 36147, 11491, 'Thanks', '2026-01-05T11:40:44Z'::timestamptz),
('3bd84a5f-655f-5d31-9c43-27908df64b8e'::uuid, 36147, 11771, 'Thanks', '2026-03-07T11:26:20Z'::timestamptz),
('9b48ac0f-d047-5929-a14e-78a0ef27ae73'::uuid, 37538, 11945, 'Pmp part', '2026-05-20T14:38:38Z'::timestamptz),
('3522d67e-0701-5271-b236-65dfee4cc2ea'::uuid, 37566, 10390, 'Miyaana helaynin ppt cashirka iyo buuga', '2026-01-11T20:10:37Z'::timestamptz),
('7c60268c-675e-59d9-98a9-8636631adabb'::uuid, 38382, 10390, 'Financial management', '2025-12-01T20:14:14Z'::timestamptz),
('3f78a59a-0a79-57d5-95ad-21f79d8817a0'::uuid, 38396, 11429, 'Waan rajeyn course - sada in Cilmi hor leh ii kordhin doonto. Ustadkana Aadban ugu mahadcelinaya.', '2025-12-28T10:02:34Z'::timestamptz),
('811c8e7c-c758-5d55-918f-00707f2166e3'::uuid, 38396, 12051, 'Construction Management 2026', '2026-05-30T15:48:01Z'::timestamptz),
('7c64d032-f7a2-5da6-94e7-259914fdec95'::uuid, 39050, 11629, '1: hadii laga helo awood aad dad ku saameyn kartid, ku hagi kartid kuna dhiiri gelin kartid waxaa tahay Hogaamiye

2: Hogaamiye Marka a tahay wa in aad leedahay Hadaf cad, dadka kula shaqenayo wa ina Dhiri gelisid, wa in aad ka dhex abuurtid kalsooni iyo xiriir wanaagsan teamka kula shaqeenayo 

3: Manager wa fuliye', '2026-02-04T08:11:59Z'::timestamptz),
('fcef4c51-05d2-5b5d-9d89-18dd01f25b1c'::uuid, 39293, 12259, 'M.a', '2026-08-18T18:34:10Z'::timestamptz),
('f0386185-92f6-50b8-af5b-ba5725a408b2'::uuid, 39293, 12259, 'Sender', '2026-09-01T14:53:34Z'::timestamptz),
('29d8a147-d81d-5a5d-acb7-27ef98339a50'::uuid, 39293, 11781, 'fadalan ma heli kara casharka oo pdf', '2026-09-21T02:41:46Z'::timestamptz),
('ccb824c1-b62f-5413-b84b-6ab5f94fc728'::uuid, 39323, 11061, 'i liked this video', '2025-11-02T06:08:48Z'::timestamptz),
('6ba46b6b-ef0e-5486-8761-e6f2b7635e60'::uuid, 39719, 11372, 'laambad folder on desctop', '2025-12-05T16:19:03Z'::timestamptz),
('86239a1a-cfee-5080-8381-4aa818aea1ba'::uuid, 39719, 6743, 'stuud aniga ina onilleka kala soo dego wuu iga diidaya maxn ku xaliyaa please i cawi.', '2026-02-03T09:02:39Z'::timestamptz),
('519c42ef-8cce-5e86-af29-3437aa0d6cec'::uuid, 39719, 10448, 'thank you lecture', '2026-05-15T12:14:15Z'::timestamptz),
('64b15e8f-cac6-598d-8ed5-f3922c214188'::uuid, 39719, 12006, 'waan dhamaystay waana fahmay', '2026-05-20T15:55:41Z'::timestamptz),
('52567ad1-e479-5226-97c3-dd2fbe9a8232'::uuid, 39719, 12134, 'Waa dhameeyay clipkaan', '2026-07-06T11:49:04Z'::timestamptz),
('d094e19d-ff0f-58bb-9b9d-15eff20f065f'::uuid, 39719, 12125, 'good teacher', '2026-07-07T06:08:27Z'::timestamptz),
('a683a408-61a2-5ef2-b366-9c8e02ea778e'::uuid, 39719, 12353, 'dhameyey wn fhmay', '2026-08-01T12:58:30Z'::timestamptz),
('e9c3c7ea-85d8-5f45-bbd8-2440a79ef456'::uuid, 39719, 11306, 'Next', '2026-08-11T13:29:45Z'::timestamptz),
('4ca83a66-5227-57b5-8b8f-2aa1129b6cf3'::uuid, 39719, 12484, 'Introduction Microsoft excel
1. Spreadsheet fundementals
2.shortcuts for navigating data in a spreadsheet
3. Data analysis with Pivot tables', '2026-09-05T10:42:05Z'::timestamptz),
('d5ef0fac-6f9e-5e9b-b33d-740cabc08505'::uuid, 39719, 12484, '4. Data visualization in excel
5.Advanced data analysis features
6. Excel with AI
7. Practical Applications of Excel in data analytics
8.Case studies and projects', '2026-09-05T10:45:43Z'::timestamptz),
('f378ce05-48ae-5e3d-b2b8-d4f99c155083'::uuid, 39719, 12747, 'Coursebkaan waanka helay waxaana rajaynaaya inaan noqdo mustaqbalka dhow data analytic dhamaystiran', '2026-10-21T07:46:48Z'::timestamptz),
('03860dbb-be57-56a9-bf61-fa6d0cf146d8'::uuid, 39720, 12126, 'Ctr+D+O+O', '2026-07-08T16:43:55Z'::timestamptz),
('a6804d80-fd22-52d8-a755-7b0aa7cb0f41'::uuid, 39722, 9227, '=text(a1,"dd,mmm,yyyy")', '2026-07-25T19:39:01Z'::timestamptz),
('5356a576-f448-5e55-8a69-e32dde8e49ac'::uuid, 39723, 12414, '22-8-2026', '2026-08-22T13:23:03Z'::timestamptz),
('ce4122ff-0eff-5a39-b101-89320b85742b'::uuid, 39724, 9227, 'DATA - DATA TOOLS - DATA VALIDATION( LIST ) THEN CLICKING', '2026-07-25T22:13:47Z'::timestamptz),
('8195b283-66ae-5008-beb8-049c37fc831f'::uuid, 39724, 12414, '22-8-2026 
=SEQUENCE(1,100) OR (100,1)
DATA VALIDATION 
1: LIST
2:DATE
3:WHOLE NUMBER', '2026-08-22T13:41:06Z'::timestamptz),
('38a36bac-4c47-5c3f-852f-bb9095ea929f'::uuid, 39724, 12466, 'this was a good lesson that opened my eyes to gain plentiful knowledge .', '2026-08-25T09:40:51Z'::timestamptz),
('62ffc83b-fbe4-5379-94a7-2ff54d96109b'::uuid, 39725, 12414, '22-8-2026', '2026-08-22T14:03:10Z'::timestamptz),
('ba22b9eb-4e7f-55c9-8145-69060f41f1c1'::uuid, 39729, 9227, 'casharkan waa muhiim', '2026-07-29T08:26:56Z'::timestamptz),
('c5358b1a-12b6-5fc8-a737-5eaa135094a5'::uuid, 39730, 9227, 'cashar muhiim ah', '2026-07-29T17:32:12Z'::timestamptz),
('53dc3fa5-b600-549d-8a44-9eed956fd495'::uuid, 39731, 9227, 'muhiim', '2026-07-30T06:38:55Z'::timestamptz),
('76ff15ac-7acf-5115-9af2-e9883daad959'::uuid, 39733, 12466, 'in conclusion, this shows that using AI in data analysis is so important according to the usefulness of it and their
 role in data analysis', '2026-08-31T10:24:55Z'::timestamptz),
('f6f59d6d-dbb8-5373-8ad8-7f677f2fb2bc'::uuid, 39735, 9227, 'muhiim', '2026-08-05T14:31:15Z'::timestamptz),
('913a215c-a4eb-5a4b-bb6c-4c1e05d2b0df'::uuid, 39736, 9227, 'slicer-ka lagu xidhiidhiyo pivot-yada ama charts-ka kale  = slicer- slicer connection and rhen choose data', '2026-08-05T14:49:40Z'::timestamptz),
('6d955202-74bc-57da-90d3-18f0c6640f60'::uuid, 39747, 10448, 'good', '2026-05-15T14:08:40Z'::timestamptz),
('f9055b04-fd3c-59ae-a253-152fbfa74c74'::uuid, 39747, 12181, 'ctrl+arrow keys =means fast and last', '2026-10-16T16:00:19Z'::timestamptz),
('28b2a334-be6a-59e9-87da-a7524fd05065'::uuid, 39836, 2010, 'Gap in explanation-Bin', '2025-12-01T20:23:10Z'::timestamptz),
('398c5122-81ba-5671-89f9-81810a2a7373'::uuid, 39838, 2010, 'Dear teacher, this is not well prepared, just in advive', '2025-12-01T20:45:56Z'::timestamptz),
('c2841f16-a07c-5661-bbec-5cc72ca5cace'::uuid, 39987, 11492, 'halkee ka helaa file ka muuuqaalada kujiraan', '2026-01-05T19:24:17Z'::timestamptz),
('41f690b2-b67c-5554-b315-3187f21c618b'::uuid, 39991, 11458, 'Selection toolkit
. Inaa waxyaabaha dhaqaajino', '2026-04-23T11:11:12Z'::timestamptz),
('337620b7-79cd-59ce-b196-18b125a5589f'::uuid, 39999, 9156, 'THNKS USTAAD', '2025-12-28T21:07:43Z'::timestamptz),
('83c1d9c9-3871-5cdf-b16b-db6f57518a06'::uuid, 40018, 9156, 'Thanks', '2026-03-02T08:17:31Z'::timestamptz),
('94d110bd-0380-592d-aa33-a6481b31dff6'::uuid, 40018, 9176, 'ustaadow cshirkan waa isku dhex qasanyhy inaa kala saar saarto jeclahan waa qeyb aad muhim video production cooporations', '2026-07-19T03:17:23Z'::timestamptz),
('4746b0f2-aa1b-581c-94bd-f0016391388a'::uuid, 40716, 11379, 'Sahra', '2025-12-03T12:50:28Z'::timestamptz),
('0d80da35-6634-589e-ba23-f4b038a36877'::uuid, 40716, 12484, 'Course Pre-Lesson Notes for report writing skills:
☆ Waa maxay warbixin
☆ Noocyada kala duwan warbixin
☆ Qaabka loo qoro warbixinada
Middle part
▪︎ Executive summary
▪︎ Significant of Executive summary
▪︎ Charts, its types and uses
▪︎ How to avoid during report writing
Finally
▪︎ Data analysis
▪︎ Report structures like business, technical, NGO''s or government 
▪︎ Users of this course for students, pinciples, managers and everybody etc', '2026-09-05T09:54:50Z'::timestamptz),
('d77a9afc-d8b2-51f0-a95d-872b6c66024d'::uuid, 40727, 11740, 'Building relationships is a very important for you', '2026-03-06T18:51:38Z'::timestamptz),
('3146db2a-b907-5eff-9a14-5902a30d12dc'::uuid, 40731, 11441, 'I went to benefit these courses', '2026-01-01T09:42:34Z'::timestamptz),
('b63e6907-09fa-55d9-a2da-236435fcf7d5'::uuid, 41522, 12128, 'Today, I am proud to have successfully completed the Modern Data Analysis Course at Banaadir Research, Consultancy and Evaluation Center (BRCE) on 23 July 2026. This journey has strengthened my knowledge and practical skills in data analysis, data visualization, and evidence-based decision-making. I sincerely thank the trainers, mentors, and the entire BRCE team for their guidance, support, and dedication throughout this learning experience. I am grateful for this opportunity and look forward to applying these valuable skills in my academic and professional career. Thank you, BRCE, for being part of my learning journey.', '2026-07-23T13:22:38Z'::timestamptz),
('02a83c68-e971-5835-9bd1-6056a7a08100'::uuid, 41555, 12006, 'waxaad ii sharaaad yar iga siisaa exel ka aan so dajiyay ee exercise ka ah qaab noocee ah looga shaqaynaa maba lahan guide line ama shaqo lay diray waa excel caadi ah oo aan soo dajiyay', '2026-05-20T19:07:27Z'::timestamptz),
('1b977187-f487-51f0-9f52-f758251364c3'::uuid, 41813, 8989, 'A good teacher can inspire hope, ignite the imagination, and instill a love of learning. Thanks Eng Walanwal', '2025-11-09T12:20:00Z'::timestamptz),
('d01708c2-ca65-5ae5-976f-53afcace39c8'::uuid, 41814, 11758, 'accountability , decision making , learning '' Transparency and efficient', '2026-07-14T07:29:44Z'::timestamptz),
('1e343b2a-a423-5bc9-ab2c-66b2910e3e32'::uuid, 41815, 11758, 'Inputs , Activities '' outputs , outcomes '' Impact', '2026-07-14T07:33:40Z'::timestamptz),
('9614ea8b-84a1-5e66-ba70-402dc2429cf3'::uuid, 41816, 11758, 'planning , data collection '' data analysis  , Reporting , learning', '2026-07-14T07:40:12Z'::timestamptz),
('45e91cda-2762-5aea-b98e-c0e2b79811c6'::uuid, 41817, 11758, 'Roots, Trunks ) Branch', '2026-07-14T08:01:41Z'::timestamptz),
('61d0248c-e99c-5634-a210-feece62fbc64'::uuid, 41820, 9490, 'goal is improved access and Quality of Education 
output 20 teacher training and 10 class room built
improves student performance increases', '2026-03-01T16:45:07Z'::timestamptz),
('13c81745-cbe6-578f-8fa1-6e61f6750712'::uuid, 41831, 8989, 'ustaad aad iyo aad baad u mahadsantahay, waxaan soo jeedin lahaa inaad ku soo darto sida loo diyaariyo XLS file oo leh survey, choice and setting marka la rabo in data collection in la sameeyo. Alle ayaa mahad leh', '2025-11-22T06:44:30Z'::timestamptz),
('fbcda95e-9bf6-5a00-9899-e0d3d7e7d076'::uuid, 43324, 6600, 'Case Scenario: School Building Project
1. Project Title
Construction of a Public Secondary School in Mogadishu, Somalia

2. Background of the Project
Due to the increasing number of students and lack of adequate educational facilities, the government and stakeholders decided to build a new public secondary school in Mogadishu. The project aims to improve access to quality education and reduce overcrowding in existing schools.

3. Project Objectives
To construct a 10‑classroom school building within 12 months

To provide a safe and conducive learning environment

To complete the project within the approved budget

To meet national construction and education standards

4. Project Scope
The project includes:

Site preparation

Construction of classrooms, offices, and toilets

Installation of electricity and water systems

Furniture and basic learning facilities

The project excludes teacher recruitment and curriculum development.

5. Key Stakeholders
Ministry of Education

Project Manager

Construction Company

Local Community

University Engineering Consultants

6. Project Management Phases
a) Initiation Phase
Needs assessment conducted

Project feasibility study approved

Project charter developed

b) Planning Phase
Work Breakdown Structure (WBS) prepared

Budget estimated

Project schedule developed

Risk management plan created

c) Execution Phase
Construction work begins

Materials procured

Quality control conducted regularly

d) Monitoring and Controlling
Progress reports prepared monthly

Budget and time monitored

Risks managed and corrective actions taken

e) Closing Phase
Final inspection conducted

Project handed over to Ministry of Education

Project completion report written

7. Project Risks and Mitigation
Risk
Mitigation
Delay in materials
Early procurement
Budget overrun
Cost control measures
Security challenges
Coordination with local authorities
8. Conclusion
The school construction project demonstrates how effective project management ensures timely completion, cost control, and quality delivery. This case scenario can be used as a practical example for university thesis writing in project management.', '2026-02-05T02:23:00Z'::timestamptz),
('4d14e6e1-9a89-5d34-802c-d8c9e5ce63fe'::uuid, 43324, 6600, 'CHAPTER ONE: INTRODUCTION
1.1 Background of the Study
Project management plays a vital role in the successful completion of construction projects. In Mogadishu, the demand for educational facilities has increased due to population growth. As a result, the government initiated a project to construct a public secondary school to improve access to quality education.

1.2 Statement of the Problem
Many school construction projects face challenges such as delays, budget overruns, and poor quality due to weak project management practices. This study examines how project management can be applied to successfully complete a school building project.

1.3 Objectives of the Study
To examine the role of project management in school construction

To identify project management phases used in the project

To analyze challenges faced during project implementation

1.4 Significance of the Study
This study will benefit:

Students studying project management

Government institutions

Construction companies

Researchers and academicians

1.5 Scope of the Study
The study focuses on the construction of a public secondary school in Mogadishu and covers planning, execution, monitoring, and completion stages.

CHAPTER TWO: LITERATURE REVIEW
2.1 Concept of Project Management
Project management involves planning, organizing, directing, and controlling resources to achieve project goals within time, cost, and quality constraints.

2.2 Project Management Phases
Initiation

Planning

Execution

Monitoring and Controlling

Closing

2.3 Construction Project Management
Construction project management focuses on managing materials, labor, cost, time, and risk to ensure successful project delivery.

CHAPTER THREE: METHODOLOGY
3.1 Research Design
The study adopts a case study research design.

3.2 Data Collection Methods
Document review

Observation

Interviews with project staff

3.3 Data Analysis
Qualitative analysis was used to interpret project activities and outcomes.

CHAPTER FOUR: CASE STUDY PRESENTATION AND ANALYSIS
4.1 Project Description
The project involved constructing a 10‑classroom secondary school within 12 months in Mogadishu.

4.2 Project Stakeholders
Ministry of Education

Project Manager

Contractor

Local Community

4.3 Project Implementation
The project followed all five project management phases and was monitored regularly to ensure quality and timely completion.

CHAPTER FIVE: CONCLUSION AND RECOMMENDATIONS
5.1 Conclusion
Effective project management contributed to the successful completion of the school construction project.

5.2 Recommendations
Use proper planning tools

Strengthen monitoring and evaluation

Improve risk management practices', '2026-02-05T02:27:19Z'::timestamptz),
('331ed972-3607-54cf-925f-8224b1b0b6c5'::uuid, 43328, 9845, 'desired future position', '2026-09-06T10:53:11Z'::timestamptz),
('3fb95e8c-6df8-574b-9a6f-9ca01e809605'::uuid, 43329, 9845, 'Business case is a formal document that justifies why a project Management', '2026-09-06T10:56:28Z'::timestamptz),
('26c4da22-2820-5032-9a57-fe0a856e29aa'::uuid, 43334, 6600, 'Tree building is a planning tool commonly used in project management and development studies to analyze problems and design effective solutions.

In Step One, the main problem is identified. For example, poor quality of education is selected as the core problem and placed at the center of the problem tree.

In Step Two, the causes and effects of the main problem are listed. Causes may include lack of qualified teachers, inadequate school facilities, insufficient learning materials, poor school management, and low teacher motivation. Effects may include low student performance, high dropout rates, unskilled graduates, high unemployment, and slow national development.

In Step Three, the Problem Tree is drawn. The main problem is placed in the middle, the causes are shown as roots, and the effects are shown as branches.

In Step Four, each problem statement is converted into a positive statement to form the Objective Tree. For example, poor quality of education becomes improved quality of education, and lack of qualified teachers becomes availability of qualified teachers.

In Step Five, the Objective Tree is used to build the Logical Framework (LogFrame). The objectives are organized into goal, purpose, outputs, and activities, along with indicators, means of verification, and assumptions.', '2026-02-05T06:40:07Z'::timestamptz),
('64d25360-503d-54dc-8dd9-6e86b70f8441'::uuid, 43346, 6600, 'Three‑Point Estimation (PERT)
Three‑Point Estimation, also known as PERT (Program Evaluation and Review Technique), is a project management technique used to estimate the time required to complete an activity when there is uncertainty. It uses three different time estimates to reduce risk and improve accuracy.

The first estimate is the Optimistic time (O). This is the shortest possible time to complete an activity if everything goes very well. For example, in the school building project, the optimistic time to complete classroom construction may be 8 weeks if materials and labor are available on time.

The second estimate is the Most Likely time (M). This is the normal time required to complete the activity under usual conditions. In the same example, the most likely time for classroom construction may be 10 weeks.

The third estimate is the Pessimistic time (P). This is the longest time the activity may take if problems occur, such as delays in materials or bad weather. For the school project, the pessimistic time may be 14 weeks.

The Expected Time (TE) is calculated using the PERT formula:

TE = (O + 4M + P) / 6

Using the example:
TE = (8 + 4×10 + 14) / 6
TE = (8 + 40 + 14) / 6
TE = 62 / 6 ≈ 10.3 weeks

This shows that the expected time to complete the classroom construction activity is about 10 weeks.

Three‑Point Estimation is useful in uncertain environments because it considers best‑case, normal, and worst‑case scenarios, helping project managers make more realistic schedules and reduce risk.', '2026-02-05T09:09:57Z'::timestamptz),
('7f6931e5-586c-5af5-9d3e-0a8e8341d1a2'::uuid, 43346, 6600, '✅ Critical Path Method (CPM) – Revision Notes
CPM is a project scheduling technique used to determine the minimum time required to complete a project.

It identifies the longest sequence of dependent activities, known as the critical path.

Activities on the critical path have zero slack (float).

Any delay in a critical activity will delay the entire project.

✅ Simple CPM Example
Activities:
A (2 weeks) → B (3 weeks) → C (4 weeks) → D (2 weeks) → E (2 weeks)

Total Project Duration:
2 + 3 + 4 + 2 + 2 = 13 weeks

Critical Path:
A – B – C – D – E

✅ Key Points to Remember
CPM uses activity durations + dependencies

Helps in planning, scheduling, and controlling projects

Useful for identifying time‑sensitive activities

Commonly shown using network diagrams and Gantt charts', '2026-02-05T09:14:41Z'::timestamptz),
('b922be4d-6d87-5e1e-9e67-5fb6198ed8ae'::uuid, 43346, 6600, '✅ PERT vs CPM – Quick Revision Notes
PERT and CPM are project scheduling techniques.

Both are used to plan, schedule, and control projects.

PERT
Uses three time estimates: Optimistic (O), Most Likely (M), Pessimistic (P)

Used when activity times are uncertain

Suitable for new or research projects

Focuses mainly on time estimation

CPM
Uses single fixed time estimates

Used when activity times are known

Suitable for construction and routine projects

Focuses on time and cost control

Key Difference
PERT = uncertainty

CPM = certainty

✅ One‑Line Exam Answer
PERT uses three time estimates for uncertain projects, while CPM uses fixed durations for well‑defined projects.', '2026-02-05T09:16:06Z'::timestamptz),
('c0f1d539-88b8-580a-94fd-ea4fbedd36aa'::uuid, 43346, 6600, '✅ Key Exam Points
PERT is used when activity times are not certain

CPM is used when activity times are known

PERT improves accuracy by considering best, normal, and worst cases

CPM helps in schedule control and resource optimization

✅ One‑Line Difference (For Exams)
PERT deals with uncertainty using three time estimates, while CPM uses fixed activity times to identify the critical path.', '2026-02-05T09:17:29Z'::timestamptz),
('b5ff7560-398e-5e58-8040-5a80fcc68d0f'::uuid, 43346, 6600, '✅ Float (Slack) Time – Revision Notes
Float (Slack) Time is the amount of time an activity can be delayed without affecting the final project completion date.

It shows the flexibility available in scheduling non‑critical activities.

Activities on the critical path have zero float.

Any delay in a critical activity will delay the entire project.

Non‑critical activities may have positive float.

These activities can be delayed within their float limit without affecting the project deadline.

Float helps project managers in resource allocation and schedule control.

✅ One‑Line Exam Answer
Float is the allowable delay of an activity that does not affect the overall project completion time.', '2026-02-05T09:20:01Z'::timestamptz),
('9362b104-55eb-55be-91f2-e1df030ff239'::uuid, 43346, 6600, '✅ 1. Network Logic (Text Form)
a → b → e → i

a → b → f → h → i

a → c → d → f → h → i

a → c → g → h → i

(This is how the network diagram would be drawn.)

✅ 2. All Possible Paths & Durations
a – b – e – i
= 4 + 6 + 4 + 2 = 16

a – b – f – h – i
= 4 + 6 + 5 + 4 + 2 = 21

a – c – d – f – h – i
= 4 + 4 + 2 + 5 + 4 + 2 = 21

a – c – g – h – i
= 4 + 4 + 3 + 4 + 2 = 17

✅ 3. Critical Path
Longest duration = 21

Critical Paths:

a – b – f – h – i

a – c – d – f – h – i

✅ Activities on these paths have zero float.

✅ 4. Project Completion Time
✅ Total Project Duration = 21 time units

✅ 5. Slack (Float) Summary
Zero Float (Critical Activities):
a, b, c, d, f, h, i

Positive Float (Non‑Critical Activities):
e, g

(These can be delayed without affecting project completion.)

✅ Exam‑Friendly Conclusion
The project will take 21 time units to complete

There are two critical paths

Critical activities must be carefully monitored

Non‑critical activities have positive float', '2026-02-05T09:28:38Z'::timestamptz),
('2ad0640e-2232-54fb-8620-1ce4328a8f83'::uuid, 43346, 6600, '✅ 1. Calculate Duration of Each Activity (PERT Formula)
Expected Time (TE)
=
O
+
4
M
+
P
6
Expected Time (TE)= 
6
O+4M+P
​
 
Activity
TE
a
(2 + 4×4 + 6) / 6 = 
4
b
(3 + 4×5 + 9) / 6 = 
5.33
c
(4 + 4×5 + 7) / 6 = 
5.17
d
(4 + 4×6 + 10) / 6 = 
6.33
e
(4 + 4×5 + 7) / 6 = 
5.17
f
(3 + 4×4 + 8) / 6 = 
4.50
g
(3 + 4×5 + 8) / 6 = 
5.17
✅ 2. Network Diagram (Logic)
a → c → e → g

a → d → f

b → e → g

(Activity e starts only after b and c are completed.)

✅ 3. All Possible Paths & Critical Path
Path 1:
a – c – e – g
= 4 + 5.17 + 5.17 + 5.17
= 19.51

Path 2:
b – e – g
= 5.33 + 5.17 + 5.17
= 15.67

Path 3:
a – d – f
= 4 + 6.33 + 4.50
= 14.83

✅ Critical Path:
👉 a – c – e – g (Longest duration)

✅ 4. Slack (Float) for Each Activity
Zero Slack (Critical Activities):
a, c, e, g

Positive Slack (Non‑Critical Activities):
b, d, f

(Non‑critical activities can be delayed without affecting project completion.)

✅ 5. Total Project Completion Time
✅ Project Duration = 19.51 time units

✅ Final Exam‑Style Summary
Expected activity times calculated using PERT formula

Critical path identified as a – c – e – g

Project will take approximately 19.5 time units

Critical activities have zero float

Non‑critical activities have positive float', '2026-02-05T09:31:03Z'::timestamptz),
('ec0d415d-354b-50d2-b6b7-641c62805b35'::uuid, 43385, 6600, 'b → e ─┐
               ↗         │
Start → a                ├→ i → Finish
               ↘         │
                 c → d ─┐
                       │
                 c → g ─┼→ h ─┘
                       │
                       └→ f', '2026-02-06T01:50:08Z'::timestamptz),
('e533709e-7bcb-572a-8c93-864873ed156a'::uuid, 43385, 6600, '✅ Add earliest/latest times (ES, EF, LS, LF)', '2026-02-06T01:51:29Z'::timestamptz),
('1c360c86-02aa-51c7-9e06-cbba38e61753'::uuid, 43385, 6600, '3. All Possible Paths & Critical Path
🔹 Path 1:
a – b – e – i
= 4 + 6 + 4 + 2 = 16

🔹 Path 2:
a – b – f – h – i
= 4 + 6 + 5 + 4 + 2 = 21

🔹 Path 3:
a – c – d – f – h – i
= 4 + 4 + 2 + 5 + 4 + 2 = 21

🔹 Path 4:
a – c – g – h – i
= 4 + 4 + 3 + 4 + 2 = 17', '2026-02-06T01:55:01Z'::timestamptz),
('55617574-4ca1-5603-a40b-9456d2ae6ab8'::uuid, 43385, 6600, 'Critical Path
✅ Longest duration = 21

✅ Critical Paths are:

a – b – f – h – i

a – c – d – f – h – i', '2026-02-06T01:56:26Z'::timestamptz),
('6216c557-ed07-511d-875c-9e37b9c3b247'::uuid, 43387, 6600, 'Activity    TE
a = (2 + 4×4 + 6) / 6 = 4
b = (3 + 4×5 + 9) / 6 = 5.33
c = (4 + 4×5 + 7) / 6 = 5.17
d = (4 + 4×6 + 10) / 6 =  6.33
e = (4 + 4×5 + 7) / 6 =  5.17
f = (3 + 4×4 + 8) / 6 =  4.50
g = (3 + 4×5 + 8) / 6 =  = 5.17', '2026-02-06T02:29:55Z'::timestamptz),
('ff99043f-a060-5288-8c34-e888030876bc'::uuid, 43387, 6600, '2. Network Diagram (Logic)
a → c → e → g

a → d → f

b → e → g', '2026-02-06T02:31:03Z'::timestamptz),
('6f6d6c74-8e8b-525e-bca3-279ca5e446b2'::uuid, 43387, 6600, '3. All Possible Paths & Critical Path
Path 1:
a – c – e – g
= 4 + 5.17 + 5.17 + 5.17
= 19.51

Path 2:
b – e – g
= 5.33 + 5.17 + 5.17
= 15.67

Path 3:
a – d – f
= 4 + 6.33 + 4.50
= 14.83

✅ Critical Path:
👉 a – c – e – g (Longest duration)', '2026-02-06T02:32:00Z'::timestamptz),
('a5e246e6-27a2-59f2-9fe1-81e4a51315c1'::uuid, 44618, 12688, 'what is tron?
most used network, low fees
TRC-20      proof of stake
fast speed      2000 transactions per second', '2026-10-09T10:31:26Z'::timestamptz),
('def63c2d-2054-5af8-b09a-c13d484a57c5'::uuid, 44652, 11579, 'Asalamu Caleykum,

Ustaad course waa wadaa lkn si gaar inaan kula kulmo ayaan rabaye.

Mahadsanid.', '2026-05-16T08:32:05Z'::timestamptz),
('a3aff22d-d030-51e3-93dc-e346fe98ca40'::uuid, 44807, 5518, 'Leonardo ai', '2026-06-01T07:13:25Z'::timestamptz),
('aaa02df2-7f08-51f7-863a-9f33e45cea00'::uuid, 44809, 5518, 'Tts free', '2026-06-01T07:33:23Z'::timestamptz),
('c3151f83-919b-5d03-b2d1-a965ab56302d'::uuid, 44809, 5518, 'Text to speech', '2026-06-01T07:33:44Z'::timestamptz),
('5919fb4a-422d-533e-8ac4-dd415bdfb1d9'::uuid, 44809, 5518, 'Si aad codka iyo sawirka iskugu dartid isticmaal vozo ai', '2026-06-01T07:38:20Z'::timestamptz),
('72496dff-7b17-5096-9059-5ff8ab8fbdc0'::uuid, 45008, 12005, 'Sum Formula:
=, +, Enter
Autosum
=sum, select all, enter
Alt + =, enter', '2026-06-28T04:57:31Z'::timestamptz),
('5557a90f-b9fd-5c91-a878-d6cc11640dbd'::uuid, 45009, 12005, 'Sum If Formula:
=sumif(range, criteria, sum range)', '2026-06-28T05:18:23Z'::timestamptz),
('b09784a9-9b33-5ea8-a784-5c9999e5baec'::uuid, 45009, 7197, 'ASC. Duhur wanagsan ustaad. Exercise data inteen ka heli karaa,si aan u practice gareyno. Halkan datasetka noo soo dhig', '2026-10-17T08:37:56Z'::timestamptz),
('b6b2635a-ebf6-5a88-b81a-c5f80a033a6d'::uuid, 45010, 12005, 'Shift + 8 Multipilcation', '2026-06-28T06:49:11Z'::timestamptz),
('f57d825a-0097-5a6e-b204-27c15ddb8610'::uuid, 45036, 12005, 'N.N', '2026-10-08T05:35:04Z'::timestamptz),
('1b728595-c98b-5524-8988-47750b07f57a'::uuid, 46759, 12175, 'Waa fahmay casharkaan, Mahad sanid Ustaad.', '2026-07-16T17:18:17Z'::timestamptz),
('af225e01-5080-5897-96d3-7261f0d4bf25'::uuid, 46767, 12289, 'Tracking number alabta numberkeda', '2026-10-08T07:40:39Z'::timestamptz),
('fbc36089-904a-530d-b60c-9e7034e6f874'::uuid, 47217, 9700, 'Maadaama conceptska uu isticmaalaya ay sadexdaan qaybood, philosophy,physics, and logic ay tahay qofkan aqoon maahir ma ku noqon karaa cilmigaan', '2026-08-08T10:05:50Z'::timestamptz),
('a7382673-8a21-5f44-995b-efcc1466d45a'::uuid, 48956, 12763, 'Ok', '2026-11-01T02:20:33Z'::timestamptz),
('86aec6da-b50d-5cee-895b-84d00a9a63f3'::uuid, 48957, 12763, 'Ok', '2026-11-01T02:20:40Z'::timestamptz),
('f685f867-91bc-5a67-aaf9-0cdbbc14dba6'::uuid, 49339, 11717, 'Common types of review article:
Articles are available in different types, each designed to adress specific research objectives and evidence synthesis needs.

Common types of of review article:
°Narrative reveiw
°Systematic Review
Scoping Review
°Rapid Reviwe
°Integrative Review
Umbrella Review', '2026-10-27T19:25:13Z'::timestamptz),
('bc732a91-45bd-5263-9fee-733eafde1b15'::uuid, 49340, 11717, 'Narative Review: is scholary article that critically summarizes synthesizes, and interprets published literature on specific topic to provide a comprehensive understanding of existing knowledge.
Key Characteristics:
synthesizes evidence from published studies
Provides a broadd overview of a research topic
Organizes evidence into legal themes
Critically discusses existing knowledge
Identifies research gaps.', '2026-10-27T19:32:03Z'::timestamptz),
('95955051-b4e7-569e-a450-a1fb2c37467b'::uuid, 49341, 11717, 'Purposes and importance of narrative articles
Purpose
Narrative review aims to summarize, synthesize and critically interpret existing research to provide a comperhensive understanding of a topic.
Importance:
Summarize the current state of knowledge
Identify research gaps and future directions
Explain emerging concepts and research trends
Support evidence based research and decision making
Provide a foundation for research studies.', '2026-10-27T19:43:14Z'::timestamptz),
('8da4a339-5fe0-5643-b242-5082a06079b3'::uuid, 49528, 12641, 'Understanding Artificial intelligence', '2026-10-05T10:54:10Z'::timestamptz);

-- comments first, then replies (a reply keeps its parent only when the parent was added)
INSERT INTO lesson_comments (id, lesson_id, course_id, user_id, parent_id, body, created_at, updated_at)
SELECT c.id, l.id, s.course_id, u.id, NULL, c.body, c.at, c.at
FROM a38_comments c
JOIN lessons l ON l.legacy_wp_id = c.wp_lesson AND l.deleted_at IS NULL
JOIN sections s ON s.id = l.section_id
JOIN users u ON u.legacy_wp_id = c.wp_user
WHERE c.parent_id IS NULL
ON CONFLICT (id) DO NOTHING;

INSERT INTO lesson_comments (id, lesson_id, course_id, user_id, parent_id, body, created_at, updated_at)
SELECT c.id, l.id, s.course_id, u.id, CASE WHEN EXISTS (SELECT 1 FROM lesson_comments p WHERE p.id = c.parent_id) THEN c.parent_id END, c.body, c.at, c.at
FROM a38_comments c
JOIN lessons l ON l.legacy_wp_id = c.wp_lesson AND l.deleted_at IS NULL
JOIN sections s ON s.id = l.section_id
JOIN users u ON u.legacy_wp_id = c.wp_user
WHERE c.parent_id IS NOT NULL
ON CONFLICT (id) DO NOTHING;

INSERT INTO lesson_notes (id, user_id, course_id, lesson_id, body, position_secs, created_at, updated_at)
SELECT n.id, u.id, s.course_id, l.id, n.body, NULL, n.at, n.at
FROM a38_notes n
JOIN lessons l ON l.legacy_wp_id = n.wp_lesson AND l.deleted_at IS NULL
JOIN sections s ON s.id = l.section_id
JOIN users u ON u.legacy_wp_id = n.wp_user
ON CONFLICT (id) DO NOTHING;

-- report: how many of the old rows are now on Laambad, and why the others are not
SELECT 'comments in file' AS what, count(*) AS n FROM a38_comments
UNION ALL SELECT 'comments on Laambad', count(*) FROM lesson_comments WHERE id IN (SELECT id FROM a38_comments)
UNION ALL SELECT '… lesson not on Laambad', count(*) FROM a38_comments c WHERE NOT EXISTS (SELECT 1 FROM lessons l WHERE l.legacy_wp_id = c.wp_lesson AND l.deleted_at IS NULL)
UNION ALL SELECT '… person not on Laambad', count(*) FROM a38_comments c WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.legacy_wp_id = c.wp_user)
UNION ALL SELECT 'notes in file', count(*) FROM a38_notes
UNION ALL SELECT 'notes on Laambad', count(*) FROM lesson_notes WHERE id IN (SELECT id FROM a38_notes);

COMMIT;
