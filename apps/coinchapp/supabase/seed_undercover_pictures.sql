-- Picture deck of Undercover: look-alike pairs. Safe to run again.
-- Same list as PICTURE_PAIRS in lib/undercover/pictures.ts (checked by
-- lib/undercover/pictures.test.ts). `language` means nothing for a picture; the
-- category keeps these rows out of the word rounds.

insert into public.undercover_word_pairs (language, category, difficulty, word_a, word_b)
select 'en', 'pictures', 'medium', 'img-' || split_part(pair, '/', 1), 'img-' || split_part(pair, '/', 2)
from regexp_split_to_table(trim(both E' \n' from '
  000/080 001/066 003/078 004/085 005/087 006/072 045/063 007/009 008/019
  010/064 011/076 012/030 013/040 014/054 015/028 016/089 017/044 018/068
  019/079 020/055 021/070 022/062 061/077 023/088 024/069 025/056 031/057
  032/043 033/075 034/060 034/098 086/092 035/058 036/049 037/046 038/059
  039/071 041/096 042/074 027/051 047/089 002/048 002/095 050/097 052/090
  053/067 065/091 073/091 045/081 051/082 001/084 029/074 026/093 083/094
'), '\s+') as pair
on conflict do nothing;
