-- Kho văn hóa dân tộc Cơ Tu: thêm nhóm "Kiến trúc" và "Nghệ thuật" (7 nhóm nội dung).
-- Giữ lại 'language' để không làm hỏng các bài cũ.
alter table app.culture_posts drop constraint if exists culture_posts_category_check;
alter table app.culture_posts add constraint culture_posts_category_check
  check (category in ('architecture', 'costume', 'arts', 'craft', 'festival', 'food', 'custom', 'language'));
