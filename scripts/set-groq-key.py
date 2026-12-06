from pathlib import Path
import getpass,re,os
p=Path(__file__).resolve().parents[1]/'gateway/.env'
key=getpass.getpass('Paste Groq API key (hidden): ').strip()
if not key.startswith('gsk_') or any(c.isspace() for c in key):raise SystemExit('Invalid Groq key format; nothing changed.')
s=p.read_text()
s=re.sub(r'^GROQ_API_KEY=.*$',lambda m:'GROQ_API_KEY='+key,s,flags=re.M) if re.search(r'^GROQ_API_KEY=',s,re.M) else s+'\nGROQ_API_KEY='+key+'\n'
p.write_text(s);os.chmod(p,0o600)
print('Key saved privately. Restart the NutriCare gateway before testing.')
