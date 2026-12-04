insert into wiw_service_categories (id, title, icon, subtitle, footnote, two_col, sort_order)
select v.id, v.title, v.icon, v.subtitle, v.footnote, v.two_col, v.sort_order
from (values
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Massages ~and~ Body Treatments', 'massage', null::text, 'Where two durations are shown, prices follow the same order.', false, 1),
  ('869ec25d-0e24-447c-bc2e-2c2e21d8dfda'::uuid, 'Skin Care ~and~ Facials', 'bloom', null::text, null::text, false, 2),
  ('388c7123-1e36-4283-9cda-923f2fd1ca8a'::uuid, 'Hand ~and~ Foot Care', 'hand', null::text, 'Where two durations are shown, prices follow the same order.', false, 3),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Waxing ~and~ Tinting', 'drop', null::text, null::text, true, 4),
  ('be2c8307-4aad-4003-a837-47dd5809a00b'::uuid, 'Slimming Solutions', 'curve', null::text, 'Slimming Combo: Cavitation / Vacuum / Laser / Lipo / RF.', false, 5),
  ('4df0353d-4978-45d8-9a4a-427c0651fbc9'::uuid, 'Kiddies Treatments', 'star', 'children aged 12 ~and~ below', null::text, false, 6)
) as v(id, title, icon, subtitle, footnote, two_col, sort_order)
where not exists (select 1 from wiw_service_categories);

insert into wiw_services (category_id, name, detail, price_text, sort_order)
select v.category_id, v.name, v.detail, v.price_text, v.sort_order
from (values
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Swedish Massage', '60 / 90 min', 'R680 / R830', 1),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Deep Tissue Massage', '60 / 90 min', 'R840 / R940', 2),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Aromatherapy Massage', '60 / 90 min', 'R800 / R920', 3),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Hot Stone Massage', '60 / 90 min', 'R750 / R830', 4),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Candle Massage', '60 / 90 min', 'R810 / R920', 5),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Pregnancy Massage', '60 min', 'R810', 6),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Couples Full Body Massage', '60 min', 'R1310', 7),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Sports Massage', '60 / 90 min', 'R850 / R1100', 8),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Back Massage', '30 / 45 min', 'R400 / R500', 9),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Indian Head Massage', '30 / 45 min', 'R380 / R410', 10),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'MLD Massage', '45 min', 'R850', 11),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Foot Massage', '30 / 45 min', 'R370 / R500', 12),
  ('d30da21f-2aac-4be8-9e80-90dcbf217547'::uuid, 'Back Exfoliation', null::text, 'R300', 13),
  ('869ec25d-0e24-447c-bc2e-2c2e21d8dfda'::uuid, 'Express Facial', '30 min', 'R450', 1),
  ('869ec25d-0e24-447c-bc2e-2c2e21d8dfda'::uuid, 'Hydrating Facial', '60 min', 'R550', 2),
  ('869ec25d-0e24-447c-bc2e-2c2e21d8dfda'::uuid, 'Nourishing Facial', '60 min', 'R700', 3),
  ('869ec25d-0e24-447c-bc2e-2c2e21d8dfda'::uuid, 'Firming Facial', '60 min', 'R700', 4),
  ('869ec25d-0e24-447c-bc2e-2c2e21d8dfda'::uuid, 'Repairing Facial', '60 min', 'R600', 5),
  ('869ec25d-0e24-447c-bc2e-2c2e21d8dfda'::uuid, 'Dermaplaning Facial', '45 min', 'R550', 6),
  ('869ec25d-0e24-447c-bc2e-2c2e21d8dfda'::uuid, 'Microneedling Facial', '60 min', 'R650', 7),
  ('869ec25d-0e24-447c-bc2e-2c2e21d8dfda'::uuid, 'Deep Cleansing Facial', '60 min', 'R620', 8),
  ('388c7123-1e36-4283-9cda-923f2fd1ca8a'::uuid, 'Manicure', '30 / 60 min', 'R250 / R300', 1),
  ('388c7123-1e36-4283-9cda-923f2fd1ca8a'::uuid, 'Pedicure', '30 / 60 min', 'R270 / R310', 2),
  ('388c7123-1e36-4283-9cda-923f2fd1ca8a'::uuid, 'Gel Pedicure', '60 min', 'R350', 3),
  ('388c7123-1e36-4283-9cda-923f2fd1ca8a'::uuid, 'Gents Gel Overlay', null::text, 'R200', 4),
  ('388c7123-1e36-4283-9cda-923f2fd1ca8a'::uuid, 'Buff ~and~ Shine', null::text, 'R170', 5),
  ('388c7123-1e36-4283-9cda-923f2fd1ca8a'::uuid, 'Foot Exfoliation ~and~ Massage', null::text, 'R300', 6),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Eyebrow Wax', null::text, 'R170', 1),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Eyelash Tint', null::text, 'R160', 2),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Eyebrow Tint', null::text, 'R160', 3),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Lip', null::text, 'R150', 4),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Chin', null::text, 'R180', 5),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Full Face', null::text, 'R330', 6),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Underarm', null::text, 'R220', 7),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Full Bikini', null::text, 'R480', 8),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Half Arm', null::text, 'R230', 9),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Half Leg', null::text, 'R300', 10),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Full Leg', null::text, 'R400', 11),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Brazilian', null::text, 'R400', 12),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Full Stomach', null::text, 'R220', 13),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Half Back', null::text, 'R230', 14),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Full Back', null::text, 'R350', 15),
  ('f736cc86-66e9-4195-8618-bf9bd7bcd2b0'::uuid, 'Vajacial', null::text, 'R550', 16),
  ('be2c8307-4aad-4003-a837-47dd5809a00b'::uuid, 'Cavitation', '1 / 8 sessions', 'R430 / R3050', 1),
  ('be2c8307-4aad-4003-a837-47dd5809a00b'::uuid, 'Lipo Laser', '1 / 8 sessions', 'R400 / R1850', 2),
  ('be2c8307-4aad-4003-a837-47dd5809a00b'::uuid, 'Skin Tightening RF ~and~ Vacuum', '1 / 8 sessions', 'R500 / R3450', 3),
  ('be2c8307-4aad-4003-a837-47dd5809a00b'::uuid, 'Slimming Combo', '1 / 8 sessions', 'R600 / R4250', 4),
  ('be2c8307-4aad-4003-a837-47dd5809a00b'::uuid, 'Wood Therapy', '30 / 60 min · 1 session', 'R480 / R600', 5),
  ('be2c8307-4aad-4003-a837-47dd5809a00b'::uuid, 'Wood Therapy', '30 / 60 min · 8 sessions', 'R3290 / R4250', 6),
  ('4df0353d-4978-45d8-9a4a-427c0651fbc9'::uuid, 'Full Body Massage', '45 min', 'R400', 1),
  ('4df0353d-4978-45d8-9a4a-427c0651fbc9'::uuid, 'Mani ~and~ Pedi', '30 min', 'R310', 2),
  ('4df0353d-4978-45d8-9a4a-427c0651fbc9'::uuid, 'Express Facial', '20 min', 'R200', 3),
  ('4df0353d-4978-45d8-9a4a-427c0651fbc9'::uuid, 'BNS Massage', '30 min', 'R210', 4)
) as v(category_id, name, detail, price_text, sort_order)
where not exists (select 1 from wiw_services)
and exists (select 1 from wiw_service_categories where id = v.category_id);

update wiw_service_categories set title = replace(title, '~and~', '&'), subtitle = replace(subtitle, '~and~', '&'), footnote = replace(footnote, '~and~', '&');
update wiw_services set name = replace(name, '~and~', '&'), detail = replace(detail, '~and~', '&'), price_text = replace(price_text, '~and~', '&');
