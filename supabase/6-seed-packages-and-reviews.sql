insert into wiw_packages (name, price_text, description, sort_order)
select v.name, v.price_text, v.description, v.sort_order
from (values
  ('Birthday Package', 'R1060', '60 min Swedish full body massage, bottle of champagne ~and~ finger foods. Per person.', 1),
  ('BNS Massage + Facial', 'R920', '45 min BNS massage, 30 min express facial ~and~ glass of champagne. Per person.', 2),
  ('Girls Day Out', 'R1000', '60 min Swedish full body massage, 30 min gel overlay toes ~and~ glass of champagne. Per person.', 3),
  ('Couples Retreat 1', 'R1850', 'Back exfoliation, 30 min BNS massage, 20 min head massage, fruit platter ~and~ bottle of champagne. Per couple.', 4),
  ('Half Day Package', 'R1000', '30 min BNS massage, 30 min head massage ~and~ 20 min foot massage. Per person.', 5),
  ('Mommy-to-Be Package', 'R1250', '60 min pregnancy full body massage, non-alcoholic champagne ~and~ finger foods. Per person.', 6),
  ('Bridal Package', 'R700', '45 min BNS massage, slice of cake ~and~ herbal tea. Per person.', 7),
  ('Me-Time Package', 'R1050', '60 min Swedish full body massage ~and~ 30 min express facial. Per person.', 8),
  ('Couples Retreat 2', 'R3150', '60 min Swedish full body massage, 30 min pedicure, 30 min express facial, light meal ~and~ bottle of champagne. Per couple.', 9),
  ('Corporate / Group Booking', 'R700', '30 min BNS massage ~and~ 20 min foot massage. Per person (minimum 6 people).', 10)
) as v(name, price_text, description, sort_order)
where not exists (select 1 from wiw_packages);

update wiw_packages set name = replace(name, '~and~', '&'), description = replace(description, '~and~', '&');

insert into wiw_reviews (name, rating, body, status)
select v.name, v.rating, v.body, 'approved'
from (values
  ('Verified Client', 5, 'I always have the best experience. I have been waxing for a year here, and there''s never been a day I haven''t enjoyed the experience. If you are looking for the best service ever, this is the place to be.'),
  ('Verified Client', 5, 'Everything was 10/10 - from the welcome, to the complimentary drinks, to the treatment itself.'),
  ('Verified Client', 5, 'First time I get feedback from a massage as well. Much appreciated, and I wish others could learn from y''all.')
) as v(name, rating, body)
where not exists (select 1 from wiw_reviews);
