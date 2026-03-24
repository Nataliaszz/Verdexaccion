import pyodbc
conn = pyodbc.connect('DRIVER={ODBC Driver 17 for SQL Server};SERVER=.\\PAPUSERVER;DATABASE=areas_verdes;UID=sa;PWD=7007;Encrypt=yes;TrustServerCertificate=yes;')
cursor = conn.cursor()
cursor.execute('SELECT id, titulo, fecha, estado, cupos_disponibles FROM voluntariados')
for row in cursor.fetchall():
    print(row)
