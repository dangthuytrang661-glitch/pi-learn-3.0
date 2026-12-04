import sys
import PyPDF2

if len(sys.argv) < 2:
    print("Usage: python pdf_reader.py <filename.pdf>")
    sys.exit(1)

pdf_path = sys.argv[1]
txt_path = pdf_path.rsplit('.', 1)[0] + '.txt'

try:
    with open(pdf_path, 'rb') as file:
        reader = PyPDF2.PdfReader(file)
        text = ""
        for page in reader.pages:
            page_text = page.extract_text()
            if page_text:
                text += page_text + "\n"
    
    with open(txt_path, 'w', encoding='utf-8') as txt_file:
        txt_file.write(text)
    print(f"Successfully converted {pdf_path} to {txt_path}")
except Exception as e:
    print(f"Error processing {pdf_path}: {e}")
    sys.exit(1)