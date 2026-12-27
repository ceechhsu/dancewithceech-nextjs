# Ground coordinates match the playable district, in metres.
studios=[(-5,'TWO-STEP STUDIO','42ffde'),(-15,'ROGER RABBIT STUDIO','ffc462'),(-25,'RUNNING MAN STUDIO','ff7194'),(15,'TWIRL & LOCK STUDIO','ffca8c'),(25,'LEO WALK STUDIO','72cfff'),(35,'SKEETER RABBIT  /  SCOOBY DOO','d8a0ff'),(5,'Vinyl Club','ff55ae')]
market=[('NORTH   /   08','7ce0ef'),('Groove Café','ffbd6a'),('ABOVE THE BELT','53ffdb'),('FANCY FOOTWORK','ff6eac'),('OFF THE TOP','c597ff'),('RADIO  94.6','ffa879'),('THE LOFT','fa6aba'),('DANCE HALL OF FAME','ffda89'),('BELOW THE BELT','54efb5'),('ECHO HALL','97beff')]
lots=[(-29,-20),(-13,-4),(4,13),(17,24),(31,39)]
signs=[(n,c) for x,n,c in studios]+market+[('CHANGING ROOM','ffd0a1'),('MARKET STREET','89ddff'),('BEAT ALLEY','ff98be'),('LISTENING STATION','45ffdf')]
# Keep the existing pavement's mint light bounce. The signs carry the cooler trim.
lower_shop=8
lower_sign=len(studios)+lower_shop
signs[lower_sign]=(market[lower_shop][0],'6fcaff')
# Use the spare 96-pixel strip underneath the main material grid.
lower_windows=(61,62)
lower_awning=63
# Atlas uses a 4px gutter around every cell.
def area(k):
 if k<21:return ((k%3)*680,(k//3)*96,680,96)
 if k>=61:return ((k-61)*160,1952,160,96)
 i=k-21
 return ((i%8)*256,672+(i//8)*256,256,256)
