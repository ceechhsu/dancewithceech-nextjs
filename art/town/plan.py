# Ground coordinates match the playable district, in metres.
studios=[(-5,'TWO-STEP STUDIO','42ffde'),(-15,'ROGER RABBIT STUDIO','ffc462'),(-25,'RUNNING MAN STUDIO','ff7194'),(15,'TWIRL & LOCK STUDIO','ffca8c'),(25,'LEO WALK STUDIO','72cfff'),(35,'SKEETER RABBIT  /  SCOOBY DOO','d8a0ff'),(5,'Vinyl Club','ff55ae')]
market=[('NORTH   /   08','7ce0ef'),('Groove Café','ffbd6a'),('ABOVE THE BELT','53ffdb'),('FANCY FOOTWORK','ff6eac'),('OFF THE TOP','c597ff'),('RADIO  94.6','ffa879'),('THE LOFT','fa6aba'),('DANCE HALL OF FAME','ffda89'),('BELOW THE BELT','54efb5'),('ECHO HALL','97beff')]
lots=[(-29,-20),(-13,-4),(4,13),(17,24),(31,39)]
signs=[(n,c) for x,n,c in studios]+market+[('EDIT AVATAR','ffd0a1'),('MARKET STREET','89ddff'),('BEAT ALLEY','ff98be'),('LISTENING STATION','45ffdf')]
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

# Private preview. The exported zone 2 slot order starts at 10. Each row
# carries its four perimeter coordinates, masonry treatment and light colour.
annex=[
 (48,58,15,21,'works','ff9661'), (67,78,15,21,'steps','74edff'),
 (67,78,32,38,'arcade','a28dff'),
 (-26,-15,51,57,'lofts','ffca7b'), (29,39,51,57,'arcade','5ce3b5'),
 (48,58,51,57,'hangar','ee6c88'), (67,78,51,57,'frames','ffb269'),
 (-26,-15,70,76,'disco','ff82ce'), (-8,3,70,76,'works','899fff'),
 (29,39,70,76,'lofts','fc9171'), (48,58,70,76,'arcade','60deee'),
 (67,78,70,76,'hangar','ffd06c')
]
entrances={11:1,16:1,17:-1}
wide_bounds=(-33,87,-6,90)
avenues=(11,26.5,43,63.5,81)
north_roads=(-16.5,0,27.5,43.5,62.5)
south_roads=(-11.5,25,43.5,62.5)
# Put lantern posts on the block corners inside the navigation buffers.
lanterns=[(x,z) for l,r,a,b,*_ in annex for x,z in [(l-.29,a-.29),(r+.29,b+.29)]]
