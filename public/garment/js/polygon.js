
function createThickLine(startPoint, endPoint, thickness, materialOptions = { color: 0xffff00 }) {
    // 1. Calculate distance and center
    const distance = startPoint.distanceTo(endPoint);
    const center = new THREE.Vector3()
        .addVectors(startPoint, endPoint)
        .multiplyScalar(0.5);

    // 2. Create geometry (thickness as width, distance as height)
    const geometry = new THREE.PlaneGeometry(thickness, distance);

    // 3. Create mesh
    const material = new THREE.MeshBasicMaterial({ ...materialOptions, side: THREE.DoubleSide });
    const lineMesh = new THREE.Mesh(geometry, material);

    // 4. Position mesh at the center
    lineMesh.position.copy(center);

    // 5. Orient the mesh to look at the end point
    // PlaneGeometry is generated on the XY plane, so we align its local Y-axis
    lineMesh.up.set(0, 0, 1); // Point the plane's 'top' towards the global Z-up
    lineMesh.lookAt(endPoint);

    // 6. Rotate 90 degrees around its own X-axis to lay it flat along the 3D line
    lineMesh.rotateOnAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);

    return lineMesh;
}


function Polygon(verticesCoordArray) {
    this.firstVertex=new PolygonVertex(this,verticesCoordArray[0].x, verticesCoordArray[0].y);

    
    //each vertex has the following properties: next, previous, nextEdge, previousEdge, colission,visiblePoint
    //TODO: the  vertices should have an ID that has a section for the user and the then increase incrementally to identify uniquivecoly the vertices, this is important
    //  to get consistency during  multiplayer

    this.firstEdge=null;
    //each edge has the following properties: next, previous
    let lastVertex=this.firstVertex;
    let newVertex;

    for(let i = 1; i < verticesCoordArray.length; i++) {
        
        newVertex=new PolygonVertex(this,verticesCoordArray[i].x, verticesCoordArray[i].y);
        lastVertex.next=newVertex;
        newVertex.previous=lastVertex;
        let newEdge=new PolygonEdge(lastVertex, newVertex);
        if (i===1){
            this.firstEdge=newEdge;
        }

        lastVertex=newVertex;
    }

    let newEdge=new PolygonEdge(lastVertex, this.firstVertex);
 
}
Polygon.prototype.polygonAddVertex = function(x, y, edgeToSplit) {
    edgeToSplit.disposeMeshes();
    const newVertex=new PolygonVertex(this, x, y);
    edgeToSplit.startVertex.nextEdge=null;
    edgeToSplit.endVertex.previousEdge=null;
    const firstEdge=new PolygonEdge(edgeToSplit.startVertex, newVertex);
    const secondEdge=new PolygonEdge(newVertex, edgeToSplit.endVertex);

    return newVertex;

}



function PolygonVertex(polygon, x, y) {
    this.polygon=polygon;
    this.position=new THREE.Vector3(x, y, 0);
    this.previous=null;
    this.next=null;
    this.previousEdge=null;
    this.nextEdge=null;

    const geometry = new THREE.PlaneGeometry(7, 7); //change size so it scales with camera zoom to preserve it constant
    const material = new THREE.MeshBasicMaterial({
        color: 0xFFFF00,
        transparent: true,
        opacity: 1.0,
        visible: false // Required for raycasting/hits!
    });
    const hitbox = new THREE.Mesh(geometry, material);
    hitbox.position.set(x, y, 0);
    sceneEdition.add(hitbox);

    this.colission=hitbox;
    this.colission.userData.parent=this;
    this.colission.userData.type="hitbox";

    const geometry2 = new THREE.PlaneGeometry(4, 4); //change size so it scales with camera zoom to preserve it constant
    const material2 = new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: false,
        opacity: 1.0,
        visible: true // Required for raycasting/hits!
    });
    const visiblePoint = new THREE.Mesh(geometry2, material2);
    visiblePoint.position.set(x, y, 0);
    sceneEdition.add(visiblePoint);

    this.visiblePoint=visiblePoint;
    visiblePoint.userData.parent=this;
    visiblePoint.userData.type="vertex";

}

PolygonVertex.prototype.removeVertex = function() {
    this.disposeMeshes();
    this.previousEdge.disposeMeshes();
    this.nextEdge.disposeMeshes();

    this.previous.nextEdge=null;
    this.next.previousEdge=null; //to satisfy the condition for the creation of Edges

    const newEdge=new PolygonEdge(this.previous, this.next);
    
}


PolygonVertex.prototype.move=function(displacementVector)
{
    this.position.add(displacementVector);
    this.colission.position.add(displacementVector);
    this.visiblePoint.position.add(displacementVector);
    this.updateEdges();

};

PolygonVertex.prototype.setPosition=function(positionVector)
{
    this.position.copy(positionVector);
    this.colission.position.copy(positionVector);
    this.visiblePoint.position.copy(positionVector);
    this.updateEdges();

    
};

PolygonVertex.prototype.updateEdges=function()
{
    this.previousEdge.updateMeshes();
    this.nextEdge.updateMeshes();
}

PolygonVertex.prototype.grabbed=function()
{
    this.colission.material.visible=true;
    this.colission.material.transparent=false;
    this.visiblePoint.material.visible=false;
    this.visiblePoint.material.transparent=true;
}

PolygonVertex.prototype.notGrabbed=function()
{
    this.colission.material.visible=false;
    this.colission.material.transparent=true;
    this.visiblePoint.material.visible=true;
    this.visiblePoint.material.transparent=false;
}
PolygonVertex.prototype.disposeMeshes=function()
{
    this.colission.geometry.dispose();
    this.colission.material.dispose();
    sceneEdition.remove(this.colission);
    this.visiblePoint.geometry.dispose();
    this.visiblePoint.material.dispose();
    sceneEdition.remove(this.visiblePoint);
}

function PolygonEdge(startVertex, endVertex) { //polygon edge will not just create the edge but also modify the null vertices it uses and adjacent edges to that the polygon makes sense with it inside
    if ((startVertex.nextEdge!==null)||(endVertex.previousEdge!==null)){ //this make this do nothing if it is trying to create an edge between vertices that already have edges, this is not allowed
        console.log("error: trying to create an edge between vertices that already have edges, this is not allowed");
        return;
    }
    if (startVertex.polygon!==endVertex.polygon){
        console.log("error: trying to create an edge between vertices that are not in the same polygon, this is not allowed");
        return;
    }

    this.polygon=startVertex.polygon;

    this.startVertex=startVertex;
    this.endVertex=endVertex;

    startVertex.nextEdge=this;
    endVertex.previousEdge=this;
    startVertex.next=endVertex;
    endVertex.previous=startVertex;


    this.previous=null;
    this.next=null;
    if (startVertex.previousEdge!==null){
        startVertex.previousEdge.next=this;
        this.previous=startVertex.previousEdge;
    }
    if (endVertex.nextEdge!==null){
        endVertex.nextEdge.previous=this;
        this.next=endVertex.nextEdge;
    }

    const hitbox=createThickLine(startVertex.position, endVertex.position, 3, { color: 0xffff00 });
    sceneEdition.add(  hitbox );

  
    hitbox.material.visible=false;
    hitbox.material.transparent=true;

    this.colission=hitbox;
    this.colission.userData.parent=this;
    this.colission.userData.type="hitbox";


    const visibleLine=createThickLine(startVertex.position, endVertex.position, 1, { color: 0x000000 });
    sceneEdition.add(  visibleLine );

    this.visibleLine=visibleLine;
    this.visibleLine.material.visible=true;
    this.visibleLine.material.transparent=false;

    visibleLine.userData.parent=this;
    visibleLine.userData.type="edge";


}


PolygonEdge.prototype.move=function(displacementVector)
{
    this.startVertex.move(displacementVector);
    this.endVertex.move(displacementVector);
}

PolygonEdge.prototype.updateMeshes=function()
{
    const visibilityHitbox=this.colission.material.visible;
    this.colission.geometry.dispose();
    this.colission.material.dispose();
    sceneEdition.remove(this.colission);

    const newHitbox=createThickLine(this.startVertex.position, this.endVertex.position, 2, { color: 0xffff00 });
    sceneEdition.add(  newHitbox );
    this.colission=newHitbox;
    this.colission.material.visible=visibilityHitbox;
    this.colission.material.transparent=!visibilityHitbox;

    this.colission.userData.parent=this;
    this.colission.userData.type="hitbox";


    const visibilityVisibleLine=this.visibleLine.material.visible;
    this.visibleLine.geometry.dispose();
    this.visibleLine.material.dispose();
    sceneEdition.remove(this.visibleLine);

    const newVisibleLine=createThickLine(this.startVertex.position, this.endVertex.position, 1, { color: 0x000000 });
    sceneEdition.add(  newVisibleLine );
    this.visibleLine=newVisibleLine;
    this.visibleLine.material.visible=visibilityVisibleLine;
    this.visibleLine.material.transparent=!visibilityVisibleLine;

    this.visibleLine.userData.parent=this;
    this.visibleLine.userData.type="hitbox";
}

PolygonEdge.prototype.grabbed=function()
{
    this.colission.material.visible=true;
    this.colission.material.transparent=false;
    this.visibleLine.material.visible=false;
    this.visibleLine.material.transparent=true;
    this.startVertex.grabbed();
    this.endVertex.grabbed();
}
PolygonEdge.prototype.notGrabbed=function()
{
    this.colission.material.visible=false;
    this.colission.material.transparent=true;
    this.visibleLine.material.visible=true;
    this.visibleLine.material.transparent=false;
    this.startVertex.notGrabbed();
    this.endVertex.notGrabbed();
}

PolygonEdge.prototype.disposeMeshes=function()
{
    this.colission.geometry.dispose();
    this.colission.material.dispose();
    sceneEdition.remove(this.colission);
    this.visibleLine.geometry.dispose();
    this.visibleLine.material.dispose();
    sceneEdition.remove(this.visibleLine);
}