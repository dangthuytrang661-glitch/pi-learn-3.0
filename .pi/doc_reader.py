import docx
import sys

# Ép chuẩn UTF-8 để Windows không bao giờ bị crash font
sys.stdout.reconfigure(encoding='utf-8')

def extract_and_save(docx_file):
    try:
        doc = docx.Document(docx_file)
        content = '\n'.join([p.text for p in doc.paragraphs if p.text.strip()])
        
        # Tự động tạo ra một file .txt cùng tên
        txt_file = docx_file.replace('.docx', '.txt')
        with open(txt_file, 'w', encoding='utf-8') as f:
            f.write(content)
            
        print(f"✅ Đã chuyển đổi thành công: {docx_file} -> {txt_file}")
        print(f"Hãy đọc file {txt_file} này để tạo flashcard.")
    except Exception as e:
        print(f"❌ Lỗi: {e}")

if __name__ == "__main__":
    if len(sys.argv) > 1:
        extract_and_save(sys.argv[1])
    else:
        print("Vui lòng cung cấp tên file!")