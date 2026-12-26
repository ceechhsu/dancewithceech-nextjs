# Ground coordinates match the playable district, in metres.
studios=[(-5,'TWO-STEP STUDIO','42ffde'),(-15,'ROGER RABBIT STUDIO','ffc462'),(-25,'RUNNING MAN STUDIO','ff7194'),(15,'TWIRL & LOCK STUDIO','ffca8c'),(25,'LEO WALK STUDIO','72cfff'),(35,'SKEETER RABBIT  /  SCOOBY DOO','d8a0ff'),(5,'Vinyl Club','ff55ae')]
market=[('NORTH   /   08','7ce0ef'),('Groove Café','ffbd6a'),('STREETWEAR STORE','53ffdb'),('SNEAKER SHOP','ff6eac'),('HAT SHOP','c597ff'),('RADIO  94.6','ffa879'),('THE LOFT','fa6aba'),('DANCE HALL OF FAME','ffda89'),('GROOVE FM','54efb5'),('ECHO HALL','97beff')]
lots=[(-29,-20),(-13,-4),(4,13),(17,24),(31,39)]
signs=[(n,c) for x,n,c in studios]+market+[('CHANGING ROOM','ffd0a1'),('MARKET STREET','89ddff'),('BEAT ALLEY','ff98be'),('LISTENING STATION','45ffdf')]
# Atlas uses a 4px gutter around every cell.
def area(k):
 if k<21:return ((k%3)*680,(k//3)*96,680,96)
 i=k-21
 return ((i%8)*256,672+(i//8)*256,256,256)
