var noise = new SimplexNoise();
var vizInit = function (){
  
  var file = document.getElementById("thefile");
  var audio = document.getElementById("audio");
  var fileBtn = document.querySelector(".file-btn");
  var uploadSection = document.querySelector(".upload-section");
  var playerContainer = document.querySelector(".player-container");
  
  document.onload = function(e){
    console.log(e);
    audio.play();
    play();
  }
  file.onchange = function(){
    fileBtn.classList.add('normal');
    uploadSection.classList.add('hidden');
    playerContainer.classList.add('active');
    var files = this.files;
    
    audio.src = URL.createObjectURL(files[0]);
    audio.load();
    audio.play();
    play();
  }
  
function play() {
    var context = new AudioContext();
    var src = context.createMediaElementSource(audio);
    var analyser = context.createAnalyser();
    src.connect(analyser);
    analyser.connect(context.destination);
    analyser.fftSize = 512;
    var bufferLength = analyser.frequencyBinCount;
    var dataArray = new Uint8Array(bufferLength);
    var scene = new THREE.Scene();
    var group = new THREE.Group();
    var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0,0,100);
    camera.lookAt(scene.position);
    scene.add(camera);

    var renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x1a1a1a);
    renderer.shadowMap.enabled = true;

    // Create ground with grid
    var groundSize = 400;
    var gridDivisions = 20;
    var gridHelper = new THREE.GridHelper(groundSize, gridDivisions, 0x3a5a7a, 0x2a4a5a);
    gridHelper.position.y = -30;
    group.add(gridHelper);

    var groundGeometry = new THREE.PlaneGeometry(groundSize, groundSize);
    var groundMaterial = new THREE.MeshStandardMaterial({
        color: 0x1a2f3f,
        side: THREE.DoubleSide,
        wireframe: false,
        metalness: 0.8,
        roughness: 0.5
    });
    
    var groundMesh = new THREE.Mesh(groundGeometry, groundMaterial);
    groundMesh.rotation.x = -0.5 * Math.PI;
    groundMesh.position.set(0, -30, 0);
    groundMesh.receiveShadow = true;
    group.add(groundMesh);

    var icosahedronGeometry = new THREE.IcosahedronGeometry(6, 4);

    var standardMaterial = new THREE.MeshStandardMaterial({
        color: 0x00d9ff,
        wireframe: false,
        metalness: 0.7,
        roughness: 0.65
    });

    var ball = new THREE.Mesh(icosahedronGeometry, standardMaterial);
    ball.position.set(0, 3, 0);
    ball.castShadow = true;
    group.add(ball);

    var ambientLight = new THREE.AmbientLight(0xffffff, 1.9);
    scene.add(ambientLight);

    var spotLight = new THREE.SpotLight(0x00f0ff, 1);
    spotLight.intensity = 1.2;
    spotLight.position.set(-20, 50, 30);
    spotLight.lookAt(ball);
    spotLight.castShadow = true;
    spotLight.shadow.mapSize.width = 2048;
    spotLight.shadow.mapSize.height = 2048;
    scene.add(spotLight);

    var pointLight = new THREE.PointLight(0xff00fa, 2);
    pointLight.position.set(20, 50, -20);
    scene.add(pointLight);
    
    scene.add(group);

    document.getElementById('out').appendChild(renderer.domElement);

    var wireframeMode = false;
    var controls = {
        wireframe: false,
        sphereColor: '#0066ff',
        groundColor: '#112331',
        toggleWireframe: function() {
            wireframeMode = !wireframeMode;
            standardMaterial.wireframe = wireframeMode;
            groundMaterial.wireframe = wireframeMode;
        }
    };

    var gui = new lil.GUI();
    gui.add(controls, 'toggleWireframe').name('Toggle Wireframe');
    gui.addColor(controls, 'sphereColor').onChange(function(value) {
        standardMaterial.color.setHex(value.replace('#', '0x'));
    }).name('Sphere Color');
    gui.addColor(controls, 'groundColor').onChange(function(value) {
        groundMaterial.color.setHex(value.replace('#', '0x'));
    }).name('Ground Color');

    window.addEventListener('resize', onWindowResize, false);

    render();
    function render() {
      analyser.getByteFrequencyData(dataArray);

      var lowerHalfArray = dataArray.slice(0, (dataArray.length/2) - 1);
      var upperHalfArray = dataArray.slice((dataArray.length/2) - 1, dataArray.length - 1);

      var overallAvg = avg(dataArray);
      var lowerMax = max(lowerHalfArray);
      var lowerAvg = avg(lowerHalfArray);
      var upperMax = max(upperHalfArray);
      var upperAvg = avg(upperHalfArray);

      var lowerMaxFr = lowerMax / lowerHalfArray.length;
      var lowerAvgFr = lowerAvg / lowerHalfArray.length;
      var upperMaxFr = upperMax / upperHalfArray.length;
      var upperAvgFr = upperAvg / upperHalfArray.length;

      makeRoughBall(ball, modulate(Math.pow(lowerMaxFr, 0.8), 0, 1, 0, 8), modulate(upperAvgFr, 0, 1, 0, 4));

      group.rotation.y += 0.005;
      renderer.render(scene, camera);
      requestAnimationFrame(render);
    }

    function onWindowResize() {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }

    function makeRoughBall(mesh, bassFr, treFr) {
        mesh.geometry.vertices.forEach(function (vertex, i) {
            var offset = mesh.geometry.parameters.radius;
            var amp = 9;
            var time = window.performance.now();
            vertex.normalize();
            var rf = 0.00001;
            var distance = (offset + bassFr ) + noise.noise3D(vertex.x + time *rf*7, vertex.y +  time*rf*8, vertex.z + time*rf*9) * amp * treFr;
            vertex.multiplyScalar(distance);
        });
        mesh.geometry.verticesNeedUpdate = true;
        mesh.geometry.normalsNeedUpdate = true;
        mesh.geometry.computeVertexNormals();
        mesh.geometry.computeFaceNormals();
    }

    audio.play();
  };
}

window.onload = vizInit();

document.body.addEventListener('touchend', function(ev) { context.resume(); });

function fractionate(val, minVal, maxVal) {
    return (val - minVal)/(maxVal - minVal);
}

function modulate(val, minVal, maxVal, outMin, outMax) {
    var fr = fractionate(val, minVal, maxVal);
    var delta = outMax - outMin;
    return outMin + (fr * delta);
}

function avg(arr){
    var total = arr.reduce(function(sum, b) { return sum + b; });
    return (total / arr.length);
}

function max(arr){
    return arr.reduce(function(a, b){ return Math.max(a, b); })
}